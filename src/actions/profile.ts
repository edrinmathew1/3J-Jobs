"use server";

import { revalidatePath } from "next/cache";
import { requireVerifiedCandidate } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/origin";
import {
  MAX_RESUME_BYTES,
  buildResumeStoragePath,
  getResumeExtension,
  hasValidResumeMagicBytes,
} from "@/lib/security/resume";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  normalizePhoneNumber,
  profileUpdateSchema,
  resumeUploadRequestSchema,
} from "@/lib/validation/auth";

export interface ProfileActionResult {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
}

export async function updateProfileAction(
  input: unknown
): Promise<ProfileActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const { supabase, user } = await requireVerifiedCandidate("/account");

  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const {
    fullName,
    phone,
    domainId,
    expectedSalary,
    salaryCurrency,
    salaryPeriod,
    experienceYears,
    qualification,
  } = parsed.data;

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      phone: normalizePhoneNumber(phone),
      domain_id: domainId || null,
      expected_salary: expectedSalary,
      salary_currency: salaryCurrency,
      salary_period: salaryPeriod,
      experience_years: experienceYears,
      qualification,
    })
    .eq("id", user.id);

  if (error) {
    return { ok: false, message: "Could not save profile changes." };
  }

  revalidatePath("/account");
  return { ok: true, message: "Profile updated successfully." };
}

export async function createProfileResumeUploadUrlAction(
  input: unknown
): Promise<{
  ok: boolean;
  signedUrl?: string;
  token?: string;
  path?: string;
  message?: string;
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const { user } = await requireVerifiedCandidate("/account");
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

  const objectPath = buildResumeStoragePath(user.id, ext);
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

export async function confirmProfileResumeUploadAction(
  storagePath: string
): Promise<ProfileActionResult & { resumePath?: string }> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const { supabase, user } = await requireVerifiedCandidate("/account");

  if (!storagePath.startsWith(`${user.id}/`)) {
    return { ok: false, message: "Invalid resume storage path." };
  }

  const ext = getResumeExtension(storagePath);
  if (!ext) {
    return { ok: false, message: "Unsupported resume file extension." };
  }

  const admin = createSupabaseAdminClient();
  const { data: blob, error: dlErr } = await admin.storage
    .from("resumes")
    .download(storagePath);

  if (dlErr || !blob) {
    return { ok: false, message: "Uploaded resume could not be verified." };
  }

  const buffer = new Uint8Array(await blob.arrayBuffer());
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_RESUME_BYTES) {
    await admin.storage.from("resumes").remove([storagePath]);
    return {
      ok: false,
      message: "Resume must be between 1 byte and 5 MB.",
    };
  }

  if (!hasValidResumeMagicBytes(buffer.slice(0, 16), ext)) {
    await admin.storage.from("resumes").remove([storagePath]);
    return {
      ok: false,
      message: "File contents do not match a valid PDF, DOC, or DOCX document.",
    };
  }

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("resume_path")
    .eq("id", user.id)
    .maybeSingle();

  const oldPath = existingProfile?.resume_path;

  const { error: updateErr } = await supabase
    .from("profiles")
    .update({
      resume_path: storagePath,
      resume_updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (updateErr) {
    await admin.storage.from("resumes").remove([storagePath]);
    return { ok: false, message: "Failed to save resume on your profile." };
  }

  if (oldPath && oldPath !== storagePath && oldPath.startsWith(`${user.id}/`)) {
    await admin.storage.from("resumes").remove([oldPath]);
  }

  revalidatePath("/account");
  return {
    ok: true,
    resumePath: storagePath,
    message: "Resume uploaded and verified.",
  };
}

export async function exportMyDataAction(): Promise<{
  ok: boolean;
  data?: Record<string, unknown>;
  message?: string;
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const { supabase, user } = await requireVerifiedCandidate("/account");

  const [{ data: profile }, { data: applications }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("applications")
      .select(
        "id, job_id, full_name, phone, email, domain_id, expected_salary, salary_currency, salary_period, experience_years, qualification, status, consent_at, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  return {
    ok: true,
    data: {
      exportedAt: new Date().toISOString(),
      account: {
        id: user.id,
        email: user.email,
        emailVerifiedAt: user.email_confirmed_at,
      },
      profile: profile ?? null,
      applications: applications ?? [],
    },
  };
}

export async function deleteMyAccountAction(
  confirmation: string
): Promise<ProfileActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  if (confirmation.trim().toUpperCase() !== "DELETE") {
    return {
      ok: false,
      message: 'Please type "DELETE" to confirm permanent account deletion.',
    };
  }

  const { supabase, user } = await requireVerifiedCandidate("/account");
  const admin = createSupabaseAdminClient();

  // 1. Collect all storage objects owned by this user + any application resumes linked to them
  const pathsToDelete = new Set<string>();
  const { data: userObjects } = await admin.storage
    .from("resumes")
    .list(user.id, { limit: 100 });

  for (const obj of userObjects ?? []) {
    if (obj.name) {
      pathsToDelete.add(`${user.id}/${obj.name}`);
    }
  }

  const { data: userApps } = await admin
    .from("applications")
    .select("id, resume_path")
    .eq("user_id", user.id);

  for (const app of userApps ?? []) {
    if (app.resume_path) {
      pathsToDelete.add(app.resume_path);
    }
  }

  if (pathsToDelete.size > 0) {
    await admin.storage.from("resumes").remove(Array.from(pathsToDelete));
  }

  // 2. Anonymize applications so aggregate pipeline stats stay intact without retaining PII
  for (const app of userApps ?? []) {
    await admin
      .from("applications")
      .update({
        user_id: null,
        full_name: "Deleted Candidate",
        phone: "REDACTED",
        email: `deleted-${app.id}@redacted.local`,
        resume_path: "",
      })
      .eq("id", app.id);
  }

  // 3. Delete profile row & log DPDP deletion audit event
  await admin.from("profiles").delete().eq("id", user.id);
  await admin.from("audit_log").insert({
    actor_id: user.id,
    action: "candidate_account_deleted",
    entity: "profiles",
    entity_id: user.id,
    metadata: { anonymized_applications: userApps?.length ?? 0 },
  });

  // 4. Delete auth user & clear session cookies
  const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
  if (deleteErr) {
    return { ok: false, message: "Could not complete account deletion." };
  }

  await supabase.auth.signOut();
  return {
    ok: true,
    message: "Your account and resume data have been deleted.",
  };
}
