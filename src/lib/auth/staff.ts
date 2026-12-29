import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { StaffRole } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ROLE_RANK: Record<StaffRole, number> = {
  recruiter: 1,
  admin: 2,
  super_admin: 3,
};

export interface StaffContext {
  userId: string;
  email: string;
  fullName: string | null;
  staffId: string;
  role: StaffRole;
  aal: "aal1" | "aal2";
}

type ResolvedStaffOutcome =
  | { status: "unauthenticated" }
  | { status: "unauthorized" }
  | { status: "ok"; context: StaffContext };

const resolveBaseStaffContext = cache(
  async (): Promise<ResolvedStaffOutcome> => {
    const supabase = await createSupabaseServerClient();

    // Verify local JWT claims (~1ms) so staff DB query runs in parallel with getUser().
    const { data: claimsData } = await supabase.auth.getClaims();
    const claimSub =
      typeof claimsData?.claims?.sub === "string"
        ? claimsData.claims.sub
        : null;

    if (claimSub) {
      const [
        {
          data: { user },
          error: authError,
        },
        { data: staffRow, error: staffError },
        { data: aalData },
      ] = await Promise.all([
        supabase.auth.getUser(),
        supabase
          .from("staff")
          .select("id, role, is_active")
          .eq("user_id", claimSub)
          .maybeSingle(),
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      ]);

      if (authError || !user || !user.email) {
        return { status: "unauthenticated" };
      }
      if (staffError || !staffRow || !staffRow.is_active) {
        return { status: "unauthorized" };
      }

      const currentAal = aalData?.currentLevel === "aal2" ? "aal2" : "aal1";
      const metaFullName =
        typeof user.user_metadata?.full_name === "string" &&
        user.user_metadata.full_name.trim().length > 0
          ? user.user_metadata.full_name.trim()
          : null;

      return {
        status: "ok",
        context: {
          userId: user.id,
          email: user.email,
          fullName: metaFullName,
          staffId: staffRow.id,
          role: staffRow.role,
          aal: currentAal,
        },
      };
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || !user.email) {
      return { status: "unauthenticated" };
    }

    const [{ data: staffRow, error: staffError }, { data: aalData }] =
      await Promise.all([
        supabase
          .from("staff")
          .select("id, role, is_active")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      ]);

    if (staffError || !staffRow || !staffRow.is_active) {
      return { status: "unauthorized" };
    }

    const currentAal = aalData?.currentLevel === "aal2" ? "aal2" : "aal1";
    const metaFullName =
      typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim().length > 0
        ? user.user_metadata.full_name.trim()
        : null;

    return {
      status: "ok",
      context: {
        userId: user.id,
        email: user.email,
        fullName: metaFullName,
        staffId: staffRow.id,
        role: staffRow.role,
        aal: currentAal,
      },
    };
  }
);

/**
 * Re-check authenticated Supabase session, active staff record, role rank,
 * and mandatory TOTP 2FA (aal2) for admin/super_admin.
 * Uses per-request React cache() so layout + page share a single auth/DB pass.
 */
export async function requireActiveStaff(options?: {
  minRole?: StaffRole;
  allowAal1ForMfaSetup?: boolean;
}): Promise<StaffContext> {
  const outcome = await resolveBaseStaffContext();

  if (outcome.status === "unauthenticated") {
    redirect("/admin/login");
  }
  if (outcome.status === "unauthorized") {
    redirect("/admin/login?error=unauthorized");
  }

  const staff = outcome.context;

  if (
    !options?.allowAal1ForMfaSetup &&
    (staff.role === "admin" || staff.role === "super_admin") &&
    staff.aal !== "aal2"
  ) {
    redirect("/admin/2fa");
  }

  if (options?.minRole && ROLE_RANK[staff.role] < ROLE_RANK[options.minRole]) {
    redirect("/admin?error=forbidden");
  }

  return staff;
}

export function isAdminRole(role: StaffRole): boolean {
  return role === "admin" || role === "super_admin";
}

export type ApiStaffAuthResult =
  | { ok: true; staff: StaffContext }
  | { ok: false; status: 401 | 403; error: string };

/** Verify staff session, active status, and admin MFA for Route Handlers (returns JSON errors, no redirect). */
export async function verifyActiveStaffApiRequest(): Promise<ApiStaffAuthResult> {
  const outcome = await resolveBaseStaffContext();

  if (outcome.status === "unauthenticated") {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  if (outcome.status === "unauthorized") {
    return { ok: false, status: 403, error: "Forbidden" };
  }

  const staff = outcome.context;
  if (
    (staff.role === "admin" || staff.role === "super_admin") &&
    staff.aal !== "aal2"
  ) {
    return { ok: false, status: 403, error: "2FA required" };
  }

  return { ok: true, staff };
}
