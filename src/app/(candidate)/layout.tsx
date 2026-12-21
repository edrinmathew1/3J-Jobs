import Link from "next/link";
import { Briefcase, FileText, LogOut, User } from "lucide-react";
import { signOutAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";

export default function CandidateLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="bg-muted/20 flex min-h-screen flex-col">
      <header className="border-border sticky top-0 z-40 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="text-brand-navy flex items-center gap-2.5 font-bold tracking-tight"
          >
            <span className="bg-primary text-primary-foreground flex h-9 w-9 items-center justify-center rounded-lg">
              <Briefcase className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-base sm:text-lg">
              3J Infotech <span className="text-primary">Careers</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/jobs"
              className="text-muted-foreground hover:text-primary hidden text-sm font-medium sm:inline-block"
            >
              Open Jobs
            </Link>
            <form action={signOutAction}>
              <Button type="submit" variant="outline" size="sm">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </Button>
            </form>
          </div>
        </div>

        {/* Candidate portal sub-navigation tabs */}
        <nav
          aria-label="Candidate portal tabs"
          className="border-border/70 border-t bg-white"
        >
          <div className="mx-auto flex max-w-5xl gap-2 px-4 sm:px-6">
            <Link
              href="/account"
              className="text-muted-foreground hover:border-primary/40 hover:text-primary inline-flex items-center gap-2 border-b-2 border-transparent px-3 py-3 text-sm font-medium transition-colors"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              Profile &amp; Resume
            </Link>
            <Link
              href="/my-applications"
              className="text-muted-foreground hover:border-primary/40 hover:text-primary inline-flex items-center gap-2 border-b-2 border-transparent px-3 py-3 text-sm font-medium transition-colors"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              My Applications
            </Link>
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
