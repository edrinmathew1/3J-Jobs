"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { ThemeToggle } from "@/components/admin/ThemeToggle";
import { RealtimeApplicantsListener } from "@/components/admin/RealtimeApplicantsListener";

function getPageTitle(pathname: string): string {
  if (pathname === "/admin") return "Dashboard";
  if (pathname.startsWith("/admin/jobs/new")) return "New Job";
  if (pathname.startsWith("/admin/jobs/")) return "Edit Job";
  if (pathname.startsWith("/admin/jobs")) return "Jobs";
  if (pathname.startsWith("/admin/applicants")) return "Applicants";
  if (pathname.startsWith("/admin/domains")) return "Domains";
  if (pathname.startsWith("/admin/staff")) return "Staff & Roles";
  if (pathname.startsWith("/admin/audit")) return "Audit Log";
  if (pathname.startsWith("/admin/profile")) return "Profile & Account";
  return "CRM";
}

export function CrmTopBar({
  staffEmail,
  staffFullName,
}: {
  staffEmail: string;
  staffFullName?: string | null;
}) {
  const pathname = usePathname();
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);

  useEffect(() => {
    setNavigatingTo(null);
  }, [pathname]);

  useEffect(() => {
    function onNavStart(e: Event) {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href;
      if (href && href !== pathname) {
        setNavigatingTo(href);
      }
    }
    window.addEventListener("3j:crm-nav-start", onNavStart);
    return () => window.removeEventListener("3j:crm-nav-start", onNavStart);
  }, [pathname]);

  const effectivePath = navigatingTo ?? pathname;
  const isNavigating = Boolean(navigatingTo && navigatingTo !== pathname);
  const title = getPageTitle(effectivePath);
  const displaySource = staffFullName?.trim() || staffEmail.trim();
  const initial = displaySource.charAt(0).toUpperCase() || "S";

  return (
    <header className="border-border bg-background sticky top-0 z-30 hidden h-14 items-center justify-between border-b px-8 md:flex">
      {isNavigating && (
        <div
          aria-hidden="true"
          className="bg-primary/20 absolute inset-x-0 bottom-0 h-0.5 overflow-hidden"
        >
          <div className="bg-primary h-full w-2/3 animate-pulse" />
        </div>
      )}
      <p className="text-foreground text-sm font-bold">{title}</p>

      <div className="flex items-center gap-3">
        <RealtimeApplicantsListener />
        <Link
          href="/admin/applicants"
          className="border-border bg-muted/40 text-muted-foreground hover:bg-secondary hover:text-foreground inline-flex h-8 items-center gap-2 rounded-md border px-3 text-xs transition-colors"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Search applicants</span>
        </Link>
        <ThemeToggle />
        <Link
          href="/admin/profile"
          aria-label="Account profile"
          title={`${staffFullName ? `${staffFullName} (${staffEmail})` : staffEmail} — Manage account`}
          className="bg-secondary text-primary ring-border hover:ring-primary/50 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ring-1 transition-all"
        >
          {initial}
        </Link>
      </div>
    </header>
  );
}
