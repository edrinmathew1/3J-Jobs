"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserCircle2,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { staffSignOutAction } from "@/actions/admin-auth";
import { ThemeToggle } from "@/components/admin/ThemeToggle";
import type { StaffRole } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

interface CrmSidebarProps {
  staffEmail: string;
  staffFullName?: string | null;
  role: StaffRole;
  newApplicantsCount?: number;
  openJobsCount?: number;
}

interface NavGroup {
  label: string;
  items: Array<{
    href: string;
    label: string;
    icon: typeof LayoutDashboard;
    exact: boolean;
    badge?: number;
  }>;
}

export function CrmSidebar({
  staffEmail,
  staffFullName,
  role,
  newApplicantsCount = 0,
  openJobsCount = 0,
}: CrmSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);
  const isAdmin = role === "admin" || role === "super_admin";
  const staffName =
    staffFullName?.trim() || staffEmail.split("@")[0] || "Staff";
  const staffInitial = staffName.charAt(0).toUpperCase() || "S";

  const groups: NavGroup[] = [
    {
      label: "Main Menu",
      items: [
        {
          href: "/admin",
          label: "Dashboard",
          icon: LayoutDashboard,
          exact: true,
        },
        {
          href: "/admin/applicants",
          label: "Applicants",
          icon: Users,
          exact: false,
          badge: newApplicantsCount > 0 ? newApplicantsCount : undefined,
        },
        {
          href: "/admin/jobs",
          label: "Jobs",
          icon: Briefcase,
          exact: false,
          badge: openJobsCount > 0 ? openJobsCount : undefined,
        },
        {
          href: "/admin/domains",
          label: "Domains",
          icon: FolderKanban,
          exact: false,
        },
      ],
    },
    ...(isAdmin
      ? [
          {
            label: "Administration",
            items: [
              {
                href: "/admin/staff",
                label: "Staff & Roles",
                icon: UserCog,
                exact: false,
              },
              {
                href: "/admin/audit",
                label: "Audit Log",
                icon: ShieldCheck,
                exact: false,
              },
            ],
          },
        ]
      : []),
    {
      label: "Account",
      items: [
        {
          href: "/admin/profile",
          label: "Profile",
          icon: UserCircle2,
          exact: false,
        },
      ],
    },
  ];

  const effectivePath = pendingHref ?? pathname;
  const isActive = (href: string, exact: boolean) =>
    exact
      ? effectivePath === href
      : effectivePath === href || effectivePath.startsWith(`${href}/`);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-3 py-4">
      <div className="space-y-4">
        <Link
          href="/admin"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 px-2"
        >
          <span className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-lg">
            <Briefcase className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-foreground text-base font-bold tracking-tight">
            3J Infotech
          </span>
        </Link>

        {/* Staff Workspace Pill */}
        <Link
          href="/admin/profile"
          onClick={() => setMobileOpen(false)}
          className="border-border dark:bg-muted/40 hover:border-primary/40 flex items-center gap-2.5 rounded-lg border bg-white/80 px-2.5 py-2 transition-colors"
        >
          <span className="bg-secondary text-primary flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold">
            {staffInitial}
          </span>
          <div className="min-w-0">
            <p className="text-foreground truncate text-xs font-semibold">
              {staffName}
            </p>
            <p className="text-muted-foreground truncate text-[11px] capitalize">
              {role.replace("_", " ")}
            </p>
          </div>
        </Link>

        <nav aria-label="CRM navigation" className="space-y-5 pt-1">
          {groups.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="text-muted-foreground px-2.5 pb-1 text-[11px] font-medium">
                {group.label}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onClick={() => {
                      if (item.href !== pathname) {
                        setPendingHref(item.href);
                        window.dispatchEvent(
                          new CustomEvent("3j:crm-nav-start", {
                            detail: { href: item.href },
                          })
                        );
                      }
                      setMobileOpen(false);
                    }}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-[13.5px] transition-colors",
                      active
                        ? "text-primary ring-border dark:bg-accent dark:text-foreground bg-white font-medium ring-1"
                        : "text-muted-foreground hover:text-foreground dark:hover:bg-muted hover:bg-white/70"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-primary" : "text-muted-foreground"
                        )}
                        aria-hidden="true"
                      />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span className="bg-primary text-primary-foreground rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="border-border/80 border-t pt-3">
        <form action={staffSignOutAction}>
          <button
            type="submit"
            className="text-muted-foreground hover:text-foreground dark:hover:bg-muted flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors hover:bg-white/70"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Log Out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <div className="border-border bg-brand-ice dark:bg-card flex h-14 items-center justify-between border-b px-4 md:hidden">
        <Link href="/admin" className="text-foreground text-sm font-semibold">
          3J Infotech <span className="text-primary">CRM</span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            aria-label={mobileOpen ? "Close CRM menu" : "Open CRM menu"}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="border-border bg-background text-foreground inline-flex h-9 w-9 items-center justify-center rounded-md border"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-border bg-brand-ice dark:bg-card border-b md:hidden">
          {sidebarContent}
        </div>
      )}

      <aside className="border-border bg-brand-ice/90 dark:bg-card hidden w-56 shrink-0 border-r md:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>
    </>
  );
}
