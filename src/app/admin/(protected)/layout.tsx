import { CrmSidebar } from "@/components/admin/CrmSidebar";
import { CrmTopBar } from "@/components/admin/CrmTopBar";
import { requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createSupabaseServerClient();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [staff, { count: newAppsCount }, { count: openJobsCount }] =
    await Promise.all([
      requireActiveStaff(),
      supabase
        .from("applications")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null)
        .eq("status", "new"),
      supabase
        .from("jobs")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .or(`closing_date.is.null,closing_date.gte.${todayIso}`),
    ]);

  return (
    <div className="bg-background text-foreground min-h-screen md:flex">
      <CrmSidebar
        staffEmail={staff.email}
        staffFullName={staff.fullName}
        role={staff.role}
        newApplicantsCount={newAppsCount ?? 0}
        openJobsCount={openJobsCount ?? 0}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <CrmTopBar staffEmail={staff.email} staffFullName={staff.fullName} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
