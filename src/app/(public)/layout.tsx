import Link from "next/link";
import { PublicHeader } from "@/components/jobs/PublicHeader";
import { PageTransition } from "@/components/ui/PageTransition";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="text-foreground flex min-h-screen flex-col bg-gradient-to-br from-white to-[#bfdbfe] dark:from-[#020617] dark:via-[#0b1f4d] dark:to-[#1d4ed8]">
      <PublicHeader />

      <main className="flex-1">
        <PageTransition>{children}</PageTransition>
      </main>

      <footer className="border-t border-slate-300/80 bg-transparent py-10 backdrop-blur-md dark:border-white/15">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 text-sm text-slate-900 sm:flex-row sm:items-center sm:px-6 dark:text-white">
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">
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
