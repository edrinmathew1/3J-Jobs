import { CrmSidebar } from "@/components/admin/CrmSidebar";
import { requireActiveStaff } from "@/lib/auth/staff";

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const staff = await requireActiveStaff();

  return (
    <div className="bg-muted/30 text-foreground min-h-screen md:flex">
      <CrmSidebar staffEmail={staff.email} role={staff.role} />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
