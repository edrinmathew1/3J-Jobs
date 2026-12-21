import type { Metadata } from "next";
import { DomainsManager } from "@/components/admin/DomainsManager";
import { isAdminRole, requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Domains",
};

export const dynamic = "force-dynamic";

export default async function AdminDomainsPage() {
  const staff = await requireActiveStaff();
  const supabase = await createSupabaseServerClient();
  const { data: domains } = await supabase
    .from("domains")
    .select("*")
    .order("name", { ascending: true });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Domains</h1>
        <p className="text-muted-foreground text-sm">
          Manage active domains shown in candidate dropdowns and job filters.
        </p>
      </div>
      <DomainsManager
        domains={domains ?? []}
        canDelete={isAdminRole(staff.role)}
      />
    </div>
  );
}
