import { CrmSidebar } from "@/components/admin/CrmSidebar";
import { CrmTopBar } from "@/components/admin/CrmTopBar";
import { requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const staff = await requireActiveStaff();
  const supabase = await createSupabaseServerClient();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [{ count: newAppsCount }, { data: pubJobs }] = await Promise.all([
    supabase
      .from("applications")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),
    supabase.from("jobs").select("id, closing_date").eq("status", "published"),
  ]);

  const openJobsCount = (pubJobs ?? []).filter(
    (j) => !j.closing_date || j.closing_date >= todayIso
  ).length;

  return (
    <div className="bg-background text-foreground min-h-screen md:flex">
      <CrmSidebar
        staffEmail={staff.email}
        role={staff.role}
        newApplicantsCount={newAppsCount ?? 0}
        openJobsCount={openJobsCount}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <CrmTopBar staffEmail={staff.email} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
