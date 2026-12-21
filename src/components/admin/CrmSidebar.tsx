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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { StaffRole } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

interface CrmSidebarProps {
  staffEmail: string;
  role: StaffRole;
}

export function CrmSidebar({ staffEmail, role }: CrmSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = role === "admin" || role === "super_admin";

  const navItems = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/admin/jobs", label: "Jobs", icon: Briefcase, exact: false },
    {
      href: "/admin/applicants",
      label: "Applicants",
      icon: Users,
      exact: false,
    },
    {
      href: "/admin/domains",
      label: "Domains",
      icon: FolderKanban,
      exact: false,
    },
    ...(isAdmin
      ? [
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
        ]
      : []),
  ];

  const isActive = (href: string, exact: boolean) =>
    exact
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="flex items-center justify-between gap-2 px-2 pb-4">
          <Link
            href="/admin"
            onClick={() => setMobileOpen(false)}
            className="text-foreground flex items-center gap-2.5 font-bold tracking-tight"
          >
            <span className="bg-primary text-primary-foreground flex h-9 w-9 items-center justify-center rounded-lg">
              <Briefcase className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-extrabold">3J Infotech</span>
              <span className="text-primary block text-xs font-semibold">
                Talent CRM
              </span>
            </div>
          </Link>
          <ThemeToggle />
        </div>

        <nav aria-label="CRM navigation" className="mt-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-border space-y-3 border-t pt-4">
        <div className="bg-muted/60 rounded-lg px-3 py-2.5">
          <p className="text-foreground truncate text-xs font-medium">
            {staffEmail}
          </p>
          <Badge variant="secondary" className="mt-1.5 text-[11px] uppercase">
            {role.replace("_", " ")}
          </Badge>
        </div>

        <form action={staffSignOutAction}>
          <Button type="submit" variant="outline" size="sm" className="w-full">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="border-border bg-card flex h-14 items-center justify-between border-b px-4 md:hidden">
        <Link href="/admin" className="text-foreground font-bold">
          3J <span className="text-primary">CRM</span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={mobileOpen ? "Close CRM menu" : "Open CRM menu"}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-border bg-card border-b md:hidden">
          {sidebarContent}
        </div>
      )}

      {/* Desktop fixed sidebar */}
      <aside className="border-border bg-card hidden w-64 shrink-0 border-r md:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>
    </>
  );
}
