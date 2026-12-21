"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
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
  role: StaffRole;
}

interface NavGroup {
  label: string | null;
  items: Array<{
    href: string;
    label: string;
    icon: typeof LayoutDashboard;
    exact: boolean;
  }>;
}

export function CrmSidebar({ staffEmail, role }: CrmSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = role === "admin" || role === "super_admin";

  const groups: NavGroup[] = [
    {
      label: null,
      items: [
        {
          href: "/admin",
          label: "Dashboard",
          icon: LayoutDashboard,
          exact: true,
        },
      ],
    },
    {
      label: "Recruiting",
      items: [
        {
          href: "/admin/applicants",
          label: "Applicants",
          icon: Users,
          exact: false,
        },
        { href: "/admin/jobs", label: "Jobs", icon: Briefcase, exact: false },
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
  ];

  const isActive = (href: string, exact: boolean) =>
    exact
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-3 py-4">
      <div>
        <div className="mb-5 flex items-center justify-between px-2">
          <Link
            href="/admin"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5"
          >
            <span className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-lg">
              <Briefcase className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-foreground text-sm font-semibold tracking-tight">
              3J Infotech
            </span>
          </Link>
        </div>

        <nav aria-label="CRM navigation" className="space-y-5">
          {groups.map((group, idx) => (
            <div key={group.label ?? idx} className="space-y-1">
              {group.label && (
                <p className="text-muted-foreground/80 px-2.5 pb-1 text-[11px] font-medium tracking-wider uppercase">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] transition-colors",
                      active
                        ? "text-primary ring-border dark:bg-accent dark:text-foreground bg-white font-medium shadow-2xs ring-1"
                        : "text-muted-foreground hover:text-foreground dark:hover:bg-muted hover:bg-white/70"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-primary" : "text-muted-foreground"
                      )}
                      aria-hidden="true"
                    />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="border-border/80 space-y-2 border-t pt-3">
        <div className="px-2.5 py-1">
          <p className="text-foreground truncate text-xs font-medium">
            {staffEmail}
          </p>
          <p className="text-muted-foreground text-[11px] capitalize">
            {role.replace("_", " ")} workspace
          </p>
        </div>

        <form action={staffSignOutAction}>
          <button
            type="submit"
            className="text-muted-foreground hover:text-foreground dark:hover:bg-muted flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors hover:bg-white/70"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile bar */}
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

      {/* Desktop clean light-blue sidebar */}
      <aside className="border-border bg-brand-ice/90 dark:bg-card hidden w-56 shrink-0 border-r md:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>
    </>
  );
}
