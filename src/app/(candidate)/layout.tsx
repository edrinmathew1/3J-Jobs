import Link from "next/link";
import { FileText, User } from "lucide-react";
import { AccountMenu } from "@/components/auth/AccountMenu";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { NotificationMenu } from "@/components/notifications/NotificationMenu";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { PageTransition } from "@/components/ui/PageTransition";

export default function CandidateLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="bg-background flex min-h-screen flex-col">
      <header className="border-border bg-card/95 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="text-brand-navy flex items-center gap-2.5 font-bold tracking-tight"
          >
            <BrandLogo className="h-9 w-9" />
            <span className="text-base sm:text-lg">
              3J Infotech <span className="text-primary">Careers</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/jobs"
              prefetch={true}
              className="text-muted-foreground hover:text-primary hidden text-sm font-medium sm:inline-block"
            >
              Open Jobs
            </Link>
            <ThemeToggle />
            <NotificationMenu />
            <AccountMenu />
          </div>
        </div>

        {/* Candidate portal sub-navigation tabs */}
        <nav
          aria-label="Candidate portal tabs"
          className="border-border/70 bg-card border-t"
        >
          <div className="mx-auto flex max-w-5xl gap-2 px-4 sm:px-6">
            <Link
              href="/account"
              prefetch={true}
              className="text-muted-foreground hover:border-primary/40 hover:text-primary inline-flex items-center gap-2 border-b-2 border-transparent px-3 py-3 text-sm font-medium transition-colors"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              Profile &amp; Resume
            </Link>
            <Link
              href="/my-applications"
              prefetch={true}
              className="text-muted-foreground hover:border-primary/40 hover:text-primary inline-flex items-center gap-2 border-b-2 border-transparent px-3 py-3 text-sm font-medium transition-colors"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              My Applications
            </Link>
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
