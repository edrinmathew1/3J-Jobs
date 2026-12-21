"use client";

import { useState } from "react";
import Link from "next/link";
import { Briefcase, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "/jobs", label: "Open Jobs" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function PublicHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="border-border sticky top-0 z-40 border-b bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="text-brand-navy flex items-center gap-2.5 font-bold tracking-tight"
          onClick={() => setMobileOpen(false)}
        >
          <span className="bg-primary text-primary-foreground flex h-9 w-9 items-center justify-center rounded-lg">
            <Briefcase className="h-5 w-5" aria-hidden="true" />
          </span>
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
          <Link href="/login">
            <Button variant="outline" size="sm">
              Sign In
            </Button>
          </Link>
          <Link href="/jobs">
            <Button size="sm">Find Jobs</Button>
          </Link>
        </nav>

        <button
          type="button"
          className="border-border text-foreground inline-flex h-11 w-11 items-center justify-center rounded-md border md:hidden"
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

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-border border-t bg-white px-4 py-4 md:hidden"
        >
          <div className="flex flex-col gap-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-foreground hover:bg-secondary hover:text-primary rounded-md px-3 py-2.5 text-sm font-medium"
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <div className="border-border mt-2 flex flex-col gap-2 border-t pt-3">
              <Link href="/login" onClick={() => setMobileOpen(false)}>
                <Button variant="outline" className="w-full">
                  Candidate Sign In
                </Button>
              </Link>
              <Link href="/jobs" onClick={() => setMobileOpen(false)}>
                <Button className="w-full">Browse Open Jobs</Button>
              </Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
