import type { Metadata } from "next";
import {
  StaffManager,
  type StaffDisplayRow,
} from "@/components/admin/StaffManager";
import { requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Staff & Roles",
};

export const dynamic = "force-dynamic";

export default async function AdminStaffPage() {
  const actor = await requireActiveStaff({ minRole: "admin" });
  const admin = createSupabaseAdminClient();

  const { data: staffRows } = await admin
    .from("staff")
    .select("*")
    .order("created_at", { ascending: true });

  const resolvedUsers = await Promise.all(
    (staffRows ?? []).map((s) => admin.auth.admin.getUserById(s.user_id))
  );

  const emailById = new Map<string, string>();
  for (const res of resolvedUsers) {
    const u = res.data?.user;
    if (u?.id && u.email) {
      emailById.set(u.id, u.email);
    }
  }

  const members: StaffDisplayRow[] = (staffRows ?? []).map((s) => ({
    id: s.id,
    user_id: s.user_id,
    email: emailById.get(s.user_id) ?? s.user_id,
    role: s.role,
    is_active: s.is_active,
    created_at: s.created_at,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Staff &amp; Roles</h1>
        <p className="text-muted-foreground text-sm">
          Invite staff members, assign recruiter/admin roles, or deactivate
          accounts. Admin and Super Admin accounts require TOTP 2FA.
        </p>
      </div>

      <StaffManager
        members={members}
        currentStaffId={actor.staffId}
        currentRole={actor.role}
      />
    </div>
  );
}
