"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Download, Menu, X } from "lucide-react";
import { AccountMenu } from "@/components/auth/AccountMenu";
import { useAuth } from "@/components/auth/AuthProvider";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { NotificationMenu } from "@/components/notifications/NotificationMenu";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function PublicHeader() {
  const { isSignedIn } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const loginHref =
    pathname && pathname !== "/login" && pathname !== "/signup"
      ? `/login?next=${encodeURIComponent(pathname)}`
      : "/login";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-300/80 bg-transparent backdrop-blur-md dark:border-white/15">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="text-brand-navy flex items-center gap-2.5 font-bold tracking-tight"
          onClick={() => setMobileOpen(false)}
        >
          <BrandLogo className="h-9 w-9" />
          <span className="text-base sm:text-lg">
            3J Infotech <span className="text-primary">Careers</span>
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 text-sm font-medium md:flex"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {item.label}
            </Link>
          ))}
          {!isSignedIn && (
            <Link href={loginHref}>
              <Button variant="outline" size="sm">
                Sign In
              </Button>
            </Link>
          )}
          <Link href="/jobs">
            <Button size="sm">Find Jobs</Button>
          </Link>
          <Link href="/install-app">
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4" aria-hidden="true" />
              Download App
            </Button>
          </Link>
          <ThemeToggle />
          <NotificationMenu />
          <AccountMenu />
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <NotificationMenu />
          <AccountMenu />
          <button
            type="button"
            className="border-border text-foreground inline-flex h-11 w-11 items-center justify-center rounded-md border"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-border bg-card border-t px-4 py-4 md:hidden"
        >
          <div className="flex flex-col gap-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-foreground hover:bg-secondary hover:text-primary flex min-h-11 items-center rounded-md px-3 text-sm font-medium"
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <div className="border-border mt-2 flex flex-col gap-2 border-t pt-3">
              {!isSignedIn && (
                <Link href={loginHref} onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Candidate Sign In
                  </Button>
                </Link>
              )}
              <Link href="/jobs" onClick={() => setMobileOpen(false)}>
                <Button variant="outline" className="w-full">
                  Browse Open Jobs
                </Button>
              </Link>
              <Link href="/install-app" onClick={() => setMobileOpen(false)}>
                <Button className="w-full">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download App
                </Button>
              </Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
