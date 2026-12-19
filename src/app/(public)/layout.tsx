import Link from "next/link";
import { Briefcase } from "lucide-react";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <header className="border-border sticky top-0 z-40 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="text-brand-navy flex items-center gap-2.5 font-bold tracking-tight"
          >
            <span className="bg-primary text-primary-foreground flex h-9 w-9 items-center justify-center rounded-lg">
              <Briefcase className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg">
              3J Infotech <span className="text-primary">Careers</span>
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-4 text-sm font-medium"
          >
            <Link
              href="/jobs"
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              Open Jobs
            </Link>
            <Link
              href="/login"
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              Candidate Sign In
            </Link>
            <Link
              href="/admin"
              className="bg-secondary text-secondary-foreground hover:bg-accent rounded-md px-3 py-1.5 transition-colors"
            >
              Staff CRM
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-border bg-muted/40 border-t py-8">
        <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm sm:flex-row sm:px-6">
          <p>
            © {new Date().getFullYear()} 3J Infotech Solutions. All rights
            reserved.
          </p>
          <div className="flex items-center gap-4">
            <span>Phase 0 Foundation</span>
            <Link href="/api/health" className="hover:text-primary">
              System Health
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
