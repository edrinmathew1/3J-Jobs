import "server-only";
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
  staffId: string;
  role: StaffRole;
  aal: "aal1" | "aal2";
}

/**
 * Re-check authenticated Supabase session, active staff record, role rank,
 * and mandatory TOTP 2FA (aal2) for admin/super_admin.
 */
export async function requireActiveStaff(options?: {
  minRole?: StaffRole;
  allowAal1ForMfaSetup?: boolean;
}): Promise<StaffContext> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email) {
    redirect("/admin/login");
  }

  const { data: staffRow, error: staffError } = await supabase
    .from("staff")
    .select("id, role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (staffError || !staffRow || !staffRow.is_active) {
    redirect("/admin/login?error=unauthorized");
  }

  const { data: aalData } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const currentAal = aalData?.currentLevel === "aal2" ? "aal2" : "aal1";

  if (
    !options?.allowAal1ForMfaSetup &&
    (staffRow.role === "admin" || staffRow.role === "super_admin") &&
    currentAal !== "aal2"
  ) {
    redirect("/admin/2fa");
  }

  if (
    options?.minRole &&
    ROLE_RANK[staffRow.role] < ROLE_RANK[options.minRole]
  ) {
    redirect("/admin?error=forbidden");
  }

  return {
    userId: user.id,
    email: user.email,
    staffId: staffRow.id,
    role: staffRow.role,
    aal: currentAal,
  };
}

export function isAdminRole(role: StaffRole): boolean {
  return role === "admin" || role === "super_admin";
}
