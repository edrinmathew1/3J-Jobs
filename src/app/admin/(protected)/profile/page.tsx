import type { Metadata } from "next";
import {
  StaffProfileManager,
  type StaffFactorSummary,
} from "@/components/admin/StaffProfileManager";
import { requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Profile & Account",
};

export const dynamic = "force-dynamic";

export default async function AdminProfilePage() {
  const staff = await requireActiveStaff();
  const supabase = await createSupabaseServerClient();
  const { data: factorsData } = await supabase.auth.mfa.listFactors();

  const factors: StaffFactorSummary[] = (factorsData?.totp ?? []).map((f) => ({
    id: f.id,
    friendlyName: f.friendly_name ?? null,
    status: f.status,
    createdAt: f.created_at,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Profile &amp; Account Management
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Manage your staff profile, password credentials, and TOTP 2FA
          authenticator devices.
        </p>
      </div>

      <StaffProfileManager
        email={staff.email}
        initialFullName={staff.fullName}
        role={staff.role}
        aal={staff.aal}
        factors={factors}
      />
    </div>
  );
}
