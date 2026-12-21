import Link from "next/link";
import { PublicHeader } from "@/components/jobs/PublicHeader";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <PublicHeader />

      <main className="flex-1">{children}</main>

      <footer className="border-border bg-muted/40 border-t py-10">
        <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 text-sm sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="text-brand-navy font-semibold">
              3J Infotech Solutions
            </p>
            <p className="mt-1">
              © {new Date().getFullYear()} 3J Infotech Solutions. All rights
              reserved.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            <Link href="/jobs" className="hover:text-primary">
              Open Jobs
            </Link>
            <Link href="/about" className="hover:text-primary">
              About
            </Link>
            <Link href="/contact" className="hover:text-primary">
              Contact
            </Link>
            <Link href="/privacy" className="hover:text-primary">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-primary">
              Terms
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
