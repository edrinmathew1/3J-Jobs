import Link from "next/link";

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="bg-muted/30 flex min-h-screen">
      <aside className="border-border bg-card hidden w-64 border-r p-6 md:block">
        <p className="text-primary text-sm font-bold tracking-wide uppercase">
          3J Infotech CRM
        </p>
        <nav
          aria-label="CRM navigation"
          className="mt-6 flex flex-col gap-2 text-sm"
        >
          <Link
            href="/admin"
            className="bg-secondary text-secondary-foreground rounded-md px-3 py-2 font-medium"
          >
            Dashboard
          </Link>
          <Link
            href="/"
            className="text-muted-foreground hover:bg-muted rounded-md px-3 py-2"
          >
            Back to Public Site
          </Link>
        </nav>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
