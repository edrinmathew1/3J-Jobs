"use server";

import { revalidatePath } from "next/cache";
import { requireActiveStaff } from "@/lib/auth/staff";
import { notifyApplicationsChangeDeferred } from "@/lib/notifications";
import { recordAuditLog, recordAuditLogDeferred } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ApplicationStatus } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { z } from "zod";
import {
  applicationIdsSchema,
  applicationNoteSchema,
  applicationStatusUpdateSchema,
} from "@/lib/validation/crm";

const uuidSchema = z.string().uuid();

export interface ApplicantNoteItem {
  id: string;
  note: string;
  created_at: string;
  staff_id: string;
  staffRole: string | null;
}

export interface ApplicantDetailData {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  expected_salary: number | null;
  salary_currency: string;
  salary_period: string;
  experience_years: number;
  qualification: string;
  additional_remarks: string | null;
  resume_path: string;
  status: ApplicationStatus;
  consent_at: string;
  created_at: string;
  job: { id: string; title: string; slug: string } | null;
  domain: { id: string; name: string } | null;
  notes: ApplicantNoteItem[];
}

export async function updateApplicantsStatusAction(input: unknown): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  const parsed = applicationStatusUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid status update payload." };
  }

  const { applicationIds, status } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("applications")
    .update({ status })
    .in("id", applicationIds);

  if (error) {
    return { ok: false, message: "Failed to update application status." };
  }

  recordAuditLogDeferred({
    actorId: staff.userId,
    action: "application_status_changed",
    entity: "applications",
    entityId: applicationIds.length === 1 ? applicationIds[0] : "bulk",
    metadata: { count: applicationIds.length, status },
  });

  notifyApplicationsChangeDeferred({
    applicationIds,
    kind: "status",
    status,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/applicants");
  revalidatePath("/my-applications");
  return {
    ok: true,
    message: `Updated ${applicationIds.length} applicant(s) to ${status}.`,
  };
}

export async function getApplicantDetailAction(applicationId: string): Promise<{
  ok: boolean;
  data?: ApplicantDetailData;
  message?: string;
}> {
  await requireActiveStaff();
  if (!uuidSchema.safeParse(applicationId).success) {
    return { ok: false, message: "Invalid applicant identifier." };
  }
  const supabase = await createSupabaseServerClient();

  const [{ data: appRow, error: appErr }, { data: notesRows }] =
    await Promise.all([
      supabase
        .from("applications")
        .select(
          "id, full_name, phone, email, expected_salary, salary_currency, salary_period, experience_years, qualification, additional_remarks, resume_path, status, consent_at, created_at, job:jobs(id, title, slug), domain:domains(id, name)"
        )
        .eq("id", applicationId)
        .maybeSingle(),
      supabase
        .from("application_notes")
        .select("id, note, created_at, staff_id, staff:staff(role)")
        .eq("application_id", applicationId)
        .order("created_at", { ascending: false }),
    ]);

  if (appErr || !appRow) {
    return { ok: false, message: "Applicant record not found." };
  }

  const typedApp = appRow as unknown as Omit<ApplicantDetailData, "notes">;
  const typedNotes = (
    (notesRows ?? []) as unknown as Array<{
      id: string;
      note: string;
      created_at: string;
      staff_id: string;
      staff: { role: string } | null;
    }>
  ).map((n) => ({
    id: n.id,
    note: n.note,
    created_at: n.created_at,
    staff_id: n.staff_id,
    staffRole: n.staff?.role ?? null,
  }));

  return {
    ok: true,
    data: {
      ...typedApp,
      notes: typedNotes,
    },
  };
}

export async function addApplicantNoteAction(input: unknown): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  const parsed = applicationNoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid note.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("application_notes").insert({
    application_id: parsed.data.applicationId,
    staff_id: staff.staffId,
    note: parsed.data.note,
  });

  if (error) {
    return { ok: false, message: "Could not save internal note." };
  }

  recordAuditLogDeferred({
    actorId: staff.userId,
    action: "application_note_added",
    entity: "application_notes",
    entityId: parsed.data.applicationId,
  });

  return { ok: true };
}

export async function deleteApplicantNoteAction(noteId: string): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  if (!uuidSchema.safeParse(noteId).success) {
    return { ok: false, message: "Invalid note identifier." };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("application_notes")
    .delete()
    .eq("id", noteId);

  if (error) {
    return { ok: false, message: "Unable to delete note." };
  }

  recordAuditLogDeferred({
    actorId: staff.userId,
    action: "application_note_deleted",
    entity: "application_notes",
    entityId: noteId,
  });

  return { ok: true };
}

export async function getApplicantResumeUrlAction(
  applicationId: string
): Promise<{
  ok: boolean;
  signedUrl?: string;
  downloadRouteUrl?: string;
  message?: string;
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  if (!uuidSchema.safeParse(applicationId).success) {
    return { ok: false, message: "Invalid applicant identifier." };
  }
  const supabase = await createSupabaseServerClient();

  const { data: appRow } = await supabase
    .from("applications")
    .select("id, resume_path")
    .eq("id", applicationId)
    .maybeSingle();

  if (!appRow || !appRow.resume_path) {
    return {
      ok: false,
      message: "No resume file attached to this application.",
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage
    .from("resumes")
    .createSignedUrl(appRow.resume_path, 60, { download: true });

  if (error || !data?.signedUrl) {
    return { ok: false, message: "Could not generate signed resume link." };
  }

  await recordAuditLog({
    actorId: staff.userId,
    action: "resume_viewed",
    entity: "applications",
    entityId: applicationId,
    metadata: { ttl_seconds: 60 },
  });

  return {
    ok: true,
    signedUrl: data.signedUrl,
    downloadRouteUrl: `/api/admin/resumes/${applicationId}`,
  };
}

function revalidateApplicationViews(): void {
  revalidatePath("/admin");
  revalidatePath("/admin/applicants");
  revalidatePath("/admin/jobs");
  revalidatePath("/my-applications");
}

export async function moveApplicationsToTrashAction(input: unknown): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  const parsed = applicationIdsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid application selection." };
  }

  const { applicationIds } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("applications")
    .update({
      deleted_at: new Date().toISOString(),
      deleted_by: staff.userId,
    })
    .in("id", applicationIds);

  if (error) {
    return { ok: false, message: "Failed to move application(s) to trash." };
  }

  recordAuditLogDeferred({
    actorId: staff.userId,
    action: "application_moved_to_trash",
    entity: "applications",
    entityId: applicationIds.length === 1 ? applicationIds[0] : "bulk",
    metadata: { count: applicationIds.length },
  });

  notifyApplicationsChangeDeferred({
    applicationIds,
    kind: "removed",
  });

  revalidateApplicationViews();
  return {
    ok: true,
    message: `Moved ${applicationIds.length} application(s) to Trash.`,
  };
}

export async function restoreApplicationsFromTrashAction(
  input: unknown
): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  const parsed = applicationIdsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid application selection." };
  }

  const { applicationIds } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("applications")
    .update({
      deleted_at: null,
      deleted_by: null,
    })
    .in("id", applicationIds);

  if (error) {
    return { ok: false, message: "Failed to restore application(s)." };
  }

  recordAuditLogDeferred({
    actorId: staff.userId,
    action: "application_restored_from_trash",
    entity: "applications",
    entityId: applicationIds.length === 1 ? applicationIds[0] : "bulk",
    metadata: { count: applicationIds.length },
  });

  revalidateApplicationViews();
  return {
    ok: true,
    message: `Restored ${applicationIds.length} application(s).`,
  };
}

export async function permanentlyDeleteApplicationsAction(
  input: unknown
): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff({ minRole: "admin" });
  const parsed = applicationIdsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid application selection." };
  }

  const { applicationIds } = parsed.data;
  const admin = createSupabaseAdminClient();

  const { data: targets } = await admin
    .from("applications")
    .select("id, resume_path")
    .in("id", applicationIds);

  const resumePaths = (targets ?? [])
    .map((r) => r.resume_path)
    .filter((p): p is string => Boolean(p && p.length > 0));

  if (resumePaths.length > 0) {
    await admin.storage.from("resumes").remove(resumePaths);
  }

  const { error } = await admin
    .from("applications")
    .delete()
    .in("id", applicationIds);

  if (error) {
    return {
      ok: false,
      message: "Failed to permanently delete application(s).",
    };
  }

  await recordAuditLog({
    actorId: staff.userId,
    action: "application_permanently_deleted",
    entity: "applications",
    entityId: applicationIds.length === 1 ? applicationIds[0] : "bulk",
    metadata: {
      count: applicationIds.length,
      resumes_removed: resumePaths.length,
    },
  });

  revalidateApplicationViews();
  return {
    ok: true,
    message: `Permanently deleted ${applicationIds.length} application(s).`,
  };
}

export async function searchPipeline(term: string) {
  await assertSameOrigin();
  await requireActiveStaff();
  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc("crm_pipeline", {
    term: z.string().trim().max(300).parse(term),
  });
  if (error || !data) throw new Error("Pipeline search failed");
  return data as unknown as import("@/lib/admin/analytics").PipelinePreview;
}
