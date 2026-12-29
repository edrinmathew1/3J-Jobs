"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sendApplicationConfirmationEmail } from "@/lib/email/mailer";
import { isJobAcceptingApplications } from "@/lib/jobs/format";
import {
  buildStatusNotificationPayload,
  insertSingleCandidateNotification,
} from "@/lib/notifications";
import { recordAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/origin";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { redactEmail, redactPhone } from "@/lib/security/redact";
import { redactInappropriateLanguage } from "@/lib/security/profanity";
import {
  MAX_RESUME_BYTES,
  buildResumeStoragePath,
  getResumeExtension,
  hasValidResumeMagicBytes,
} from "@/lib/security/resume";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  normalizePhoneNumber,
  resumeUploadRequestSchema,
  submitApplicationSchema,
} from "@/lib/validation/application";

export interface CreateApplicationUploadUrlResult {
  ok: boolean;
  signedUrl?: string;
  token?: string;
  path?: string;
  message?: string;
}

export interface SubmitApplicationResult {
  ok: boolean;
  applicationId?: string;
  jobTitle?: string;
  jobSlug?: string;
  isVerifiedUser?: boolean;
  duplicate?: boolean;
  emailSent?: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
}

const UUID_PATTERN =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const GUEST_PATH_RE = new RegExp(`^guest-${UUID_PATTERN}/`);

async function removeStorageObjectSafely(path: string): Promise<void> {
  try {
    const admin = createSupabaseAdminClient();
    await admin.storage.from("resumes").remove([path]);
  } catch {
    // Best-effort cleanup; ignore storage cleanup failures.
  }
}

export async function createApplicationUploadUrlAction(
  input: unknown
): Promise<CreateApplicationUploadUrlResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const ip = await getClientIp();
  const rate = await checkRateLimit({
    key: `apply:upload:${ip}`,
    limit: 15,
    windowSeconds: 3600,
  });
  if (!rate.allowed) {
    return {
      ok: false,
      message: `Too many upload attempts. Please try again in ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s).`,
    };
  }

  const parsed = resumeUploadRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid resume file.",
    };
  }

  const ext = getResumeExtension(parsed.data.fileName);
  if (!ext) {
    return { ok: false, message: "Resume must be PDF, DOC, or DOCX." };
  }

  let ownerFolder = `guest-${globalThis.crypto.randomUUID()}`;
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user && user.email_confirmed_at) {
      ownerFolder = user.id;
    }
  } catch {
    // Fall back to guest folder if session lookup fails.
  }

  const objectPath = buildResumeStoragePath(ownerFolder, ext);
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage
    .from("resumes")
    .createSignedUploadUrl(objectPath);

  if (error || !data) {
    return { ok: false, message: "Unable to prepare secure resume upload." };
  }

  return {
    ok: true,
    signedUrl: data.signedUrl,
    token: data.token,
    path: objectPath,
  };
}

export async function submitApplicationAction(
  input: unknown
): Promise<SubmitApplicationResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const parsed = submitApplicationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;
  const ip = await getClientIp();

  const turnstile = await verifyTurnstileToken({
    token: data.turnstileToken,
    remoteIp: ip,
    required: true,
  });
  if (!turnstile.success) {
    return {
      ok: false,
      message: turnstile.error ?? "Verification check failed. Please retry.",
    };
  }

  const [ipRate, emailRate] = await Promise.all([
    checkRateLimit({
      key: `apply:submit:ip:${ip}`,
      limit: 5,
      windowSeconds: 3600,
    }),
    checkRateLimit({
      key: `apply:submit:email:${data.email}`,
      limit: 5,
      windowSeconds: 3600,
    }),
  ]);

  if (!ipRate.allowed || !emailRate.allowed) {
    const waitSeconds = Math.max(
      ipRate.retryAfterSeconds,
      emailRate.retryAfterSeconds
    );
    return {
      ok: false,
      message: `Too many application attempts. Please try again in ${Math.max(1, Math.ceil(waitSeconds / 60))} minute(s).`,
    };
  }

  let verifiedUserId: string | null = null;
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user && user.email_confirmed_at) {
      verifiedUserId = user.id;
    }
  } catch {
    verifiedUserId = null;
  }

  const admin = createSupabaseAdminClient();

  const { data: job, error: jobError } = await admin
    .from("jobs")
    .select("id, title, slug, status, closing_date")
    .eq("id", data.jobId)
    .maybeSingle();

  if (jobError || !job) {
    if (data.resumeSource === "upload") {
      await removeStorageObjectSafely(data.resumePath);
    }
    return { ok: false, message: "This job posting could not be found." };
  }

  if (!isJobAcceptingApplications(job.status, job.closing_date)) {
    if (data.resumeSource === "upload") {
      await removeStorageObjectSafely(data.resumePath);
    }
    return {
      ok: false,
      message: "Applications for this position are now closed.",
    };
  }

  const { data: domain } = await admin
    .from("domains")
    .select("id, is_active")
    .eq("id", data.domainId)
    .eq("is_active", true)
    .maybeSingle();

  if (!domain) {
    return {
      ok: false,
      message: "Please select an active domain.",
      fieldErrors: { domainId: ["Please select an active domain."] },
    };
  }

  const ext = getResumeExtension(data.resumePath);
  if (!ext) {
    if (data.resumeSource === "upload") {
      await removeStorageObjectSafely(data.resumePath);
    }
    return {
      ok: false,
      message: "Resume must be a PDF, DOC, or DOCX file.",
    };
  }

  let finalResumePath = data.resumePath;

  if (data.resumeSource === "profile") {
    if (!verifiedUserId || !data.resumePath.startsWith(`${verifiedUserId}/`)) {
      return {
        ok: false,
        message: "Your stored resume is unavailable. Please upload a resume.",
      };
    }

    const { data: profileRow } = await admin
      .from("profiles")
      .select("resume_path")
      .eq("id", verifiedUserId)
      .maybeSingle();

    if (!profileRow || profileRow.resume_path !== data.resumePath) {
      return {
        ok: false,
        message: "Your stored resume has changed. Please upload a resume.",
      };
    }

    const snapshotPath = buildResumeStoragePath(verifiedUserId, ext);
    const { error: copyError } = await admin.storage
      .from("resumes")
      .copy(data.resumePath, snapshotPath);

    if (copyError) {
      return {
        ok: false,
        message:
          "Could not attach your stored resume. Please upload your resume file.",
      };
    }

    finalResumePath = snapshotPath;
  } else {
    const validOwnerPrefix = verifiedUserId
      ? data.resumePath.startsWith(`${verifiedUserId}/`) ||
        GUEST_PATH_RE.test(data.resumePath)
      : GUEST_PATH_RE.test(data.resumePath);

    if (!validOwnerPrefix) {
      return { ok: false, message: "Invalid resume upload path." };
    }

    const { data: blob, error: dlError } = await admin.storage
      .from("resumes")
      .download(data.resumePath);

    if (dlError || !blob) {
      return {
        ok: false,
        message: "Uploaded resume could not be verified. Please upload again.",
      };
    }

    const buffer = new Uint8Array(await blob.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_RESUME_BYTES) {
      await removeStorageObjectSafely(data.resumePath);
      return {
        ok: false,
        message: "Resume must be between 1 byte and 5 MB.",
      };
    }

    if (!hasValidResumeMagicBytes(buffer.slice(0, 16), ext)) {
      await removeStorageObjectSafely(data.resumePath);
      return {
        ok: false,
        message:
          "File contents do not match a valid PDF, DOC, or DOCX document.",
      };
    }
  }

  const normalizedPhone = normalizePhoneNumber(data.phone);
  const consentAt = new Date().toISOString();
  const redactedRemarks = data.additionalRemarks
    ? redactInappropriateLanguage(data.additionalRemarks).text
    : null;

  const { data: inserted, error: insertError } = await admin
    .from("applications")
    .insert({
      job_id: job.id,
      user_id: verifiedUserId,
      full_name: data.fullName,
      phone: normalizedPhone,
      email: data.email,
      domain_id: data.domainId,
      expected_salary: data.expectedSalary,
      salary_currency: data.salaryCurrency,
      salary_period: data.salaryPeriod,
      experience_years: data.experienceYears,
      qualification: data.qualification,
      resume_path: finalResumePath,
      additional_remarks: redactedRemarks,
      status: "new",
      consent_at: consentAt,
    })
    .select("id")
    .single();

  if (insertError) {
    await removeStorageObjectSafely(finalResumePath);

    if (insertError.code === "23505") {
      return {
        ok: false,
        duplicate: true,
        message:
          "You have already applied for this position with this email address.",
      };
    }

    console.error(
      `[apply] Failed to insert application for job ${job.id} (${redactEmail(data.email)}, ${redactPhone(normalizedPhone)})`
    );
    return {
      ok: false,
      message: "We could not submit your application. Please try again.",
    };
  }

  await recordAuditLog({
    actorId: verifiedUserId,
    action: "application_submitted",
    entity: "applications",
    entityId: inserted.id,
    metadata: { job_slug: job.slug, is_guest: !verifiedUserId },
  });

  if (verifiedUserId) {
    await insertSingleCandidateNotification(
      buildStatusNotificationPayload({
        userId: verifiedUserId,
        applicationId: inserted.id,
        status: "new",
        jobTitle: job.title,
        isInitialSubmission: true,
      })
    );
  }

  try {
    revalidatePath("/admin");
    revalidatePath("/admin/applicants");
    revalidatePath("/admin/jobs");
    revalidatePath("/my-applications");
  } catch {
    // Ignore when invoked outside Next.js request context (e.g. unit tests).
  }

  const mailResult = await sendApplicationConfirmationEmail({
    to: data.email,
    applicantName: data.fullName,
    jobTitle: job.title,
    jobSlug: job.slug,
    applicationId: inserted.id,
  });

  console.info(
    `[apply] Application ${inserted.id} submitted for job ${job.slug} by ${redactEmail(data.email)} (${redactPhone(normalizedPhone)})`
  );

  return {
    ok: true,
    applicationId: inserted.id,
    jobTitle: job.title,
    jobSlug: job.slug,
    isVerifiedUser: Boolean(verifiedUserId),
    emailSent: mailResult.sent,
  };
}

const quickApplySchema = z.object({
  jobId: z.string().uuid("Invalid job identifier."),
});

export interface QuickApplyResult {
  ok: boolean;
  applicationId?: string;
  jobTitle?: string;
  duplicate?: boolean;
  requiresAuth?: boolean;
  incompleteProfile?: boolean;
  message?: string;
}

export async function quickApplyAction(
  input: unknown
): Promise<QuickApplyResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const parsed = quickApplySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid job selected." };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email_confirmed_at) {
    return {
      ok: false,
      requiresAuth: true,
      message: "Please sign in with a verified account to use Quick Apply.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "full_name, phone, email, domain_id, expected_salary, salary_currency, salary_period, experience_years, qualification, resume_path, consent_at"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profile ||
    !profile.full_name?.trim() ||
    !profile.phone?.trim() ||
    !profile.email?.trim() ||
    !profile.qualification?.trim() ||
    !profile.resume_path
  ) {
    return {
      ok: false,
      incompleteProfile: true,
      message:
        "Please complete your profile details and upload a resume on your Account page before using Quick Apply.",
    };
  }

  const ip = await getClientIp();
  const [ipRate, emailRate] = await Promise.all([
    checkRateLimit({
      key: `apply:submit:ip:${ip}`,
      limit: 10,
      windowSeconds: 3600,
    }),
    checkRateLimit({
      key: `apply:submit:email:${profile.email.toLowerCase()}`,
      limit: 10,
      windowSeconds: 3600,
    }),
  ]);

  if (!ipRate.allowed || !emailRate.allowed) {
    const waitSeconds = Math.max(
      ipRate.retryAfterSeconds,
      emailRate.retryAfterSeconds
    );
    return {
      ok: false,
      message: `Too many application attempts. Please try again in ${Math.max(1, Math.ceil(waitSeconds / 60))} minute(s).`,
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: job, error: jobError } = await admin
    .from("jobs")
    .select("id, title, slug, domain_id, status, closing_date")
    .eq("id", parsed.data.jobId)
    .maybeSingle();

  if (jobError || !job) {
    return { ok: false, message: "This job posting could not be found." };
  }

  if (!isJobAcceptingApplications(job.status, job.closing_date)) {
    return {
      ok: false,
      message: "Applications for this position are now closed.",
    };
  }

  const ext = getResumeExtension(profile.resume_path);
  if (!ext) {
    return {
      ok: false,
      incompleteProfile: true,
      message: "Your saved resume format is invalid. Please re-upload it.",
    };
  }

  const snapshotPath = buildResumeStoragePath(user.id, ext);
  const { error: copyError } = await admin.storage
    .from("resumes")
    .copy(profile.resume_path, snapshotPath);

  if (copyError) {
    return {
      ok: false,
      message:
        "Could not attach your saved resume. Please try again or update your resume in Profile.",
    };
  }

  const normalizedPhone = normalizePhoneNumber(profile.phone);
  const consentAt = profile.consent_at ?? new Date().toISOString();

  const { data: inserted, error: insertError } = await admin
    .from("applications")
    .insert({
      job_id: job.id,
      user_id: user.id,
      full_name: profile.full_name,
      phone: normalizedPhone,
      email: profile.email.toLowerCase(),
      domain_id: profile.domain_id ?? job.domain_id,
      expected_salary: profile.expected_salary,
      salary_currency: profile.salary_currency,
      salary_period: profile.salary_period,
      experience_years: profile.experience_years ?? 0,
      qualification: profile.qualification,
      resume_path: snapshotPath,
      status: "new",
      consent_at: consentAt,
    })
    .select("id")
    .single();

  if (insertError) {
    await removeStorageObjectSafely(snapshotPath);

    if (insertError.code === "23505") {
      return {
        ok: false,
        duplicate: true,
        message: "You have already applied for this position.",
      };
    }

    console.error(
      `[quick-apply] Failed to insert application for job ${job.id} (${redactEmail(profile.email)}, ${redactPhone(normalizedPhone)})`
    );
    return {
      ok: false,
      message: "We could not submit your application. Please try again.",
    };
  }

  await recordAuditLog({
    actorId: user.id,
    action: "application_submitted",
    entity: "applications",
    entityId: inserted.id,
    metadata: { job_slug: job.slug, is_guest: false, quick_apply: true },
  });

  await insertSingleCandidateNotification(
    buildStatusNotificationPayload({
      userId: user.id,
      applicationId: inserted.id,
      status: "new",
      jobTitle: job.title,
      isInitialSubmission: true,
    })
  );

  try {
    revalidatePath("/admin");
    revalidatePath("/admin/applicants");
    revalidatePath("/admin/jobs");
    revalidatePath("/my-applications");
  } catch {
    // Ignore when invoked outside Next.js request context (e.g. unit tests).
  }

  await sendApplicationConfirmationEmail({
    to: profile.email,
    applicantName: profile.full_name,
    jobTitle: job.title,
    jobSlug: job.slug,
    applicationId: inserted.id,
  });

  return {
    ok: true,
    applicationId: inserted.id,
    jobTitle: job.title,
  };
}
