"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, LogIn, LogOut, User, UserPlus } from "lucide-react";
import { signOutAction } from "@/actions/auth";
import { useAuth } from "@/components/auth/AuthProvider";
import { clearPwaRuntimeCaches } from "@/components/pwa/SignOutButton";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function getInitials(fullName: string | null, email: string): string {
  const source = fullName?.trim() || email.split("@")[0] || "U";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AccountMenu() {
  const { user, refreshAuth } = useAuth();
  const pathname = usePathname();
  const loginHref =
    pathname && pathname !== "/login" && pathname !== "/signup"
      ? `/login?next=${encodeURIComponent(pathname)}`
      : "/login";
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isPending, startTransition] = useTransition();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.avatarUrl]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleMouseDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleMouseDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleMouseDown);
    };
  }, [open]);

  function handleSignOut() {
    startTransition(async () => {
      setOpen(false);
      await clearPwaRuntimeCaches();
      try {
        await createSupabaseBrowserClient().auth.signOut();
      } catch {
        await signOutAction();
        return;
      }
      await refreshAuth();
      window.location.assign("/");
    });
  }

  const showAvatarImage = Boolean(user?.avatarUrl && !avatarFailed);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? "Close account menu" : "Open account menu"}
        aria-expanded={open}
        aria-haspopup="menu"
        className="border-border bg-secondary text-brand-navy hover:border-primary/60 focus-visible:ring-ring relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:outline-none md:h-9 md:w-9"
      >
        <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
          {showAvatarImage ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={user!.avatarUrl!}
              alt={user?.fullName || "User avatar"}
              className="h-full w-full object-cover"
              onError={() => setAvatarFailed(true)}
            />
          ) : user ? (
            <span aria-hidden="true">
              {getInitials(user.fullName, user.email)}
            </span>
          ) : (
            <User className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        {!user && (
          <span
            aria-hidden="true"
            className="bg-primary text-primary-foreground ring-background absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full text-[10px] leading-none font-bold ring-2"
          >
            ?
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account menu"
          className="border-border bg-card text-card-foreground absolute top-full right-0 z-50 mt-2 w-56 origin-top-right rounded-xl border p-1.5 shadow-lg"
        >
          {user ? (
            <>
              <div className="border-border mb-1 border-b px-3 py-2">
                <p className="text-brand-navy truncate text-sm font-semibold">
                  {user.fullName || "Candidate"}
                </p>
                <p className="text-muted-foreground truncate text-xs">
                  {user.email}
                </p>
              </div>
              <Link
                href="/account"
                prefetch={true}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="text-foreground hover:bg-secondary hover:text-primary flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors"
              >
                <User className="h-4 w-4 shrink-0" aria-hidden="true" />
                Profile
              </Link>
              <Link
                href="/my-applications"
                prefetch={true}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="text-foreground hover:bg-secondary hover:text-primary flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors"
              >
                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                My Applications
              </Link>
              <div className="border-border my-1 border-t" />
              <button
                type="button"
                role="menuitem"
                disabled={isPending}
                onClick={handleSignOut}
                className="text-destructive hover:bg-destructive/10 flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors disabled:opacity-50"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                {isPending ? "Signing out..." : "Sign Out"}
              </button>
            </>
          ) : (
            <>
              <Link
                href={loginHref}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="text-foreground hover:bg-secondary hover:text-primary flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors"
              >
                <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                Sign In
              </Link>
              <Link
                href="/signup"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="text-foreground hover:bg-secondary hover:text-primary flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors"
              >
                <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                Register
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
