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
  async (verifyFreshSession = false): Promise<ResolvedStaffOutcome> => {
    const supabase = await createSupabaseServerClient();

    // Fast path: verify local JWT claims (~1ms cached JWKS) and check live Postgres staff row.
    // Skips the extra ~350ms remote Auth /user round-trip on normal CRM tab navigations.
    if (!verifyFreshSession) {
      const { data: claimsData } = await supabase.auth.getClaims();
      const claims = claimsData?.claims as
        | {
            sub?: unknown;
            email?: unknown;
            aal?: unknown;
            user_metadata?: { full_name?: unknown };
          }
        | undefined;

      const claimSub = typeof claims?.sub === "string" ? claims.sub : null;
      const claimEmail =
        typeof claims?.email === "string" ? claims.email : null;

      if (claimSub && claimEmail) {
        const { data: staffRow, error: staffError } = await supabase
          .from("staff")
          .select("id, role, is_active")
          .eq("user_id", claimSub)
          .maybeSingle();

        if (staffError || !staffRow || !staffRow.is_active) {
          return { status: "unauthorized" };
        }

        const currentAal = claims?.aal === "aal2" ? "aal2" : "aal1";
        const metaFullName =
          typeof claims?.user_metadata?.full_name === "string" &&
          claims.user_metadata.full_name.trim().length > 0
            ? claims.user_metadata.full_name.trim()
            : null;

        return {
          status: "ok",
          context: {
            userId: claimSub,
            email: claimEmail,
            fullName: metaFullName,
            staffId: staffRow.id,
            role: staffRow.role,
            aal: currentAal,
          },
        };
      }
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
  verifyFreshSession?: boolean;
}): Promise<StaffContext> {
  const outcome = await resolveBaseStaffContext(options?.verifyFreshSession);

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
