import { CrmSidebar } from "@/components/admin/CrmSidebar";
import { CrmTopBar } from "@/components/admin/CrmTopBar";
import { requireActiveStaff } from "@/lib/auth/staff";

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const staff = await requireActiveStaff();

  return (
    <div className="bg-background text-foreground min-h-screen md:flex">
      <CrmSidebar staffEmail={staff.email} role={staff.role} />
      <div className="flex min-w-0 flex-1 flex-col">
        <CrmTopBar staffEmail={staff.email} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-8 sm:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
