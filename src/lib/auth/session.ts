import "server-only";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import {
  buildRemovedNotificationPayload,
  buildStatusNotificationPayload,
} from "@/lib/notifications";
import { escapeIlikePattern } from "@/lib/security/redact";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ApplicationStatus } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Link any earlier guest applications matching the verified user's email
 * (`user_id IS NULL`) to their account.
 */
export async function linkGuestApplicationsForVerifiedUser(
  userId: string,
  email: string
): Promise<number> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return 0;

  const admin = createSupabaseAdminClient();
  const { data: unlinked, error: findErr } = await admin
    .from("applications")
    .select("id, status, deleted_at, job:jobs(title)")
    .is("user_id", null)
    .ilike("email", escapeIlikePattern(normalizedEmail));

  if (findErr || !unlinked || unlinked.length === 0) {
    return 0;
  }

  const typedUnlinked = unlinked as unknown as Array<{
    id: string;
    status: ApplicationStatus;
    deleted_at: string | null;
    job: { title: string } | null;
  }>;

  const ids = typedUnlinked.map((row) => row.id);
  const { error: updateErr } = await admin
    .from("applications")
    .update({ user_id: userId })
    .in("id", ids)
    .is("user_id", null);

  if (updateErr) {
    return 0;
  }

  try {
    const payloads = typedUnlinked.map((row) => {
      const jobTitle = row.job?.title ?? "3J Infotech Role";
      if (row.deleted_at) {
        return buildRemovedNotificationPayload({
          userId,
          applicationId: row.id,
          jobTitle,
        });
      }
      return buildStatusNotificationPayload({
        userId,
        applicationId: row.id,
        status: row.status,
        jobTitle,
        isInitialSubmission: row.status === "new",
      });
    });
    if (payloads.length > 0) {
      await admin.from("notifications").insert(payloads);
    }
  } catch {
    // Non-blocking notification backfill.
  }

  await admin.from("audit_log").insert({
    actor_id: userId,
    action: "guest_applications_linked",
    entity: "applications",
    entity_id: userId,
    metadata: { linked_count: ids.length },
  });

  return ids.length;
}

/** Ensure a candidate profile row exists after email verification or OAuth sign-in. */
export async function ensureCandidateProfile(user: User): Promise<void> {
  if (!user.email) return;

  const admin = createSupabaseAdminClient();
  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (existing) return;

  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const fullName =
    typeof meta?.full_name === "string" && meta.full_name.trim().length > 0
      ? meta.full_name.trim()
      : typeof meta?.name === "string" && meta.name.trim().length > 0
        ? meta.name.trim()
        : user.email.split("@")[0] || "Candidate";

  await admin.from("profiles").insert({
    id: user.id,
    full_name: fullName,
    email: user.email.toLowerCase(),
    phone: typeof meta?.phone === "string" ? meta.phone : null,
    domain_id:
      typeof meta?.domain_id === "string" && meta.domain_id.length > 0
        ? meta.domain_id
        : null,
    expected_salary:
      typeof meta?.expected_salary === "number" ? meta.expected_salary : null,
    salary_currency:
      typeof meta?.salary_currency === "string" ? meta.salary_currency : "INR",
    salary_period:
      meta?.salary_period === "month" || meta?.salary_period === "hour"
        ? meta.salary_period
        : "year",
    experience_years:
      typeof meta?.experience_years === "number" ? meta.experience_years : 0,
    qualification:
      typeof meta?.qualification === "string" ? meta.qualification : null,
    consent_at:
      typeof meta?.consent_at === "string"
        ? meta.consent_at
        : new Date().toISOString(),
  });
}

/** Require an authenticated, email-verified candidate session for Server Components & Actions. */
export async function requireVerifiedCandidate(
  redirectPath = "/account",
  options: { ensureProfileAndLink?: boolean } = {}
) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect(`/login?next=${encodeURIComponent(redirectPath)}`);
  }

  if (!user.email_confirmed_at) {
    redirect("/verify");
  }

  if (options.ensureProfileAndLink !== false) {
    await ensureCandidateProfile(user);
    if (user.email) {
      await linkGuestApplicationsForVerifiedUser(user.id, user.email);
    }
  }

  return { supabase, user };
}
