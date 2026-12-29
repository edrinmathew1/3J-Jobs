"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireActiveStaff } from "@/lib/auth/staff";
import { recordAuditLogDeferred } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { sanitizeJobHtml } from "@/lib/security/sanitize-html";
import type { JobStatus } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { z } from "zod";
import { jobFormSchema } from "@/lib/validation/crm";

const uuidSchema = z.string().uuid();

export interface CrmActionResult {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  id?: string;
}

function revalidatePublicJobCaches(slug?: string): void {
  revalidateTag("jobs");
  revalidateTag("domains");
  if (slug) {
    revalidateTag(`job:${slug}`);
    revalidatePath(`/jobs/${slug}`);
    revalidatePath(`/jobs/${slug}/apply`);
  }
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/admin");
  revalidatePath("/admin/jobs");
}

export async function createJobAction(
  input: unknown
): Promise<CrmActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  const parsed = jobFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted job fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;
  const sanitizedJd = sanitizeJobHtml(data.jdHtml);
  const supabase = await createSupabaseServerClient();

  const { data: inserted, error } = await supabase
    .from("jobs")
    .insert({
      title: data.title,
      slug: data.slug,
      domain_id: data.domainId,
      location: data.location,
      work_mode: data.workMode,
      job_type: data.jobType,
      experience_min: data.experienceMin,
      experience_max: data.experienceMax,
      salary_min: data.salaryMin,
      salary_max: data.salaryMax,
      salary_currency: data.salaryCurrency,
      salary_period: data.salaryPeriod,
      show_salary: data.showSalary,
      openings: data.openings,
      jd_html: sanitizedJd,
      requirements: data.requirements,
      closing_date: data.closingDate || null,
      status: data.status,
      created_by: staff.staffId,
      published_at:
        data.status === "published" ? new Date().toISOString() : null,
    })
    .select("id, slug")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      message:
        error?.code === "23505"
          ? "A job with this slug already exists."
          : "Failed to create job.",
    };
  }

  recordAuditLogDeferred({
    actorId: staff.userId,
    action: "job_created",
    entity: "jobs",
    entityId: inserted.id,
    metadata: { status: data.status, slug: inserted.slug },
  });

  revalidatePublicJobCaches(inserted.slug);
  return { ok: true, id: inserted.id, message: "Job created." };
}

export async function updateJobAction(
  jobId: string,
  input: unknown
): Promise<CrmActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  if (!uuidSchema.safeParse(jobId).success) {
    return { ok: false, message: "Invalid job identifier." };
  }
  const parsed = jobFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted job fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;
  const sanitizedJd = sanitizeJobHtml(data.jdHtml);
  const supabase = await createSupabaseServerClient();

  const { data: existing } = await supabase
    .from("jobs")
    .select("slug, published_at")
    .eq("id", jobId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, message: "Job not found." };
  }

  const { error } = await supabase
    .from("jobs")
    .update({
      title: data.title,
      slug: data.slug,
      domain_id: data.domainId,
      location: data.location,
      work_mode: data.workMode,
      job_type: data.jobType,
      experience_min: data.experienceMin,
      experience_max: data.experienceMax,
      salary_min: data.salaryMin,
      salary_max: data.salaryMax,
      salary_currency: data.salaryCurrency,
      salary_period: data.salaryPeriod,
      show_salary: data.showSalary,
      openings: data.openings,
      jd_html: sanitizedJd,
      requirements: data.requirements,
      closing_date: data.closingDate || null,
      status: data.status,
      published_at:
        data.status === "published" && !existing.published_at
          ? new Date().toISOString()
          : existing.published_at,
    })
    .eq("id", jobId);

  if (error) {
    return {
      ok: false,
      message:
        error.code === "23505"
          ? "Slug already in use by another job."
          : "Failed to update job.",
    };
  }

  recordAuditLogDeferred({
    actorId: staff.userId,
    action: "job_updated",
    entity: "jobs",
    entityId: jobId,
    metadata: { status: data.status, slug: data.slug },
  });

  if (existing.slug !== data.slug) {
    revalidatePublicJobCaches(existing.slug);
  }
  revalidatePublicJobCaches(data.slug);
  return {
    ok: true,
    id: jobId,
    message: "Job saved and public cache updated.",
  };
}

export async function setJobStatusAction(
  jobId: string,
  status: JobStatus
): Promise<CrmActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  if (!uuidSchema.safeParse(jobId).success) {
    return { ok: false, message: "Invalid job identifier." };
  }
  const supabase = await createSupabaseServerClient();

  const { data: existing } = await supabase
    .from("jobs")
    .select("slug, published_at, status")
    .eq("id", jobId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, message: "Job not found." };
  }

  const { error } = await supabase
    .from("jobs")
    .update({
      status,
      published_at:
        status === "published" && !existing.published_at
          ? new Date().toISOString()
          : existing.published_at,
    })
    .eq("id", jobId);

  if (error) {
    return { ok: false, message: "Unable to change job status." };
  }

  recordAuditLogDeferred({
    actorId: staff.userId,
    action: "job_status_changed",
    entity: "jobs",
    entityId: jobId,
    metadata: { from: existing.status, to: status },
  });

  revalidatePublicJobCaches(existing.slug);
  return { ok: true, message: `Job status changed to ${status}.` };
}

export async function duplicateJobAction(
  jobId: string
): Promise<CrmActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  if (!uuidSchema.safeParse(jobId).success) {
    return { ok: false, message: "Invalid job identifier." };
  }
  const supabase = await createSupabaseServerClient();

  const { data: source } = await supabase
    .from("jobs")
    .select("*")
    .eq("id", jobId)
    .maybeSingle();

  if (!source) {
    return { ok: false, message: "Source job not found." };
  }

  const suffix = globalThis.crypto.randomUUID().slice(0, 6);
  const newSlug = `${source.slug.slice(0, 110)}-copy-${suffix}`;

  const { data: created, error } = await supabase
    .from("jobs")
    .insert({
      title: `${source.title} (Copy)`,
      slug: newSlug,
      domain_id: source.domain_id,
      location: source.location,
      work_mode: source.work_mode,
      job_type: source.job_type,
      experience_min: source.experience_min,
      experience_max: source.experience_max,
      salary_min: source.salary_min,
      salary_max: source.salary_max,
      salary_currency: source.salary_currency,
      salary_period: source.salary_period,
      show_salary: source.show_salary,
      openings: source.openings,
      jd_html: sanitizeJobHtml(source.jd_html),
      requirements: source.requirements,
      closing_date: source.closing_date,
      status: "draft",
      created_by: staff.staffId,
      published_at: null,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, message: "Failed to duplicate job." };
  }

  recordAuditLogDeferred({
    actorId: staff.userId,
    action: "job_duplicated",
    entity: "jobs",
    entityId: created.id,
    metadata: { source_job_id: jobId },
  });

  revalidatePublicJobCaches();
  return { ok: true, id: created.id, message: "Job duplicated as draft." };
}

export async function deleteJobAction(jobId: string): Promise<CrmActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff({ minRole: "admin" });
  if (!uuidSchema.safeParse(jobId).success) {
    return { ok: false, message: "Invalid job identifier." };
  }
  const supabase = await createSupabaseServerClient();

  const { data: existing } = await supabase
    .from("jobs")
    .select("slug")
    .eq("id", jobId)
    .maybeSingle();

  const { error } = await supabase.from("jobs").delete().eq("id", jobId);
  if (error) {
    return {
      ok: false,
      message:
        error.code === "23503"
          ? "Cannot delete a job that already has applicants. Close or archive it instead."
          : "Failed to delete job.",
    };
  }

  recordAuditLogDeferred({
    actorId: staff.userId,
    action: "job_deleted",
    entity: "jobs",
    entityId: jobId,
  });

  revalidatePublicJobCaches(existing?.slug);
  return { ok: true, message: "Job deleted." };
}
