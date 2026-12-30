"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, BellRing, CheckCheck, ExternalLink, X } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  isIosDevice,
  isStandalonePwa,
  showForegroundBrowserNotification,
  subscribeDeviceToWebPush,
  supportsWebPush,
} from "@/lib/pwa/push-client";
import type { NotificationType } from "@/lib/supabase/database.types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export interface CandidateNotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  href: string;
  is_read: boolean;
  created_at: string;
}

export function NotificationMenu() {
  const { user, isSignedIn } = useAuth();
  const [items, setItems] = useState<CandidateNotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [toastItem, setToastItem] = useState<CandidateNotificationItem | null>(
    null
  );
  const [browserPermission, setBrowserPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported");
  const [iosNeedsInstallForPush, setIosNeedsInstallForPush] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isIosDevice() && !isStandalonePwa()) {
      setIosNeedsInstallForPush(true);
    }
    if ("Notification" in window) {
      setBrowserPermission(window.Notification.permission);
      if (
        isSignedIn &&
        window.Notification.permission === "granted" &&
        supportsWebPush() &&
        vapidPublicKey
      ) {
        void subscribeDeviceToWebPush(vapidPublicKey).then((res) => {
          if (res.subscribed) setPushSubscribed(true);
        });
      }
    }
  }, [isSignedIn, vapidPublicKey]);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) {
      setItems([]);
      return;
    }
    try {
      const supabase = createSupabaseBrowserClient();
      const { data } = await supabase
        .from("notifications")
        .select("id, type, title, message, href, is_read, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (data) {
        setItems(data);
      }
    } catch {
      // Ignore if client Supabase env vars are missing in isolated unit tests.
    }
  }, [user?.id]);

  useEffect(() => {
    if (!isSignedIn || !user?.id) {
      setItems([]);
      return;
    }

    void loadNotifications();

    let channel: ReturnType<
      ReturnType<typeof createSupabaseBrowserClient>["channel"]
    > | null = null;
    try {
      const supabase = createSupabaseBrowserClient();
      channel = supabase
        .channel(`candidate-notifications-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            const incoming = payload.new as CandidateNotificationItem;
            if (!incoming?.id) return;

            setItems((prev) => {
              if (prev.some((p) => p.id === incoming.id)) return prev;
              return [incoming, ...prev].slice(0, 20);
            });
            setToastItem(incoming);

            if (
              typeof window !== "undefined" &&
              "Notification" in window &&
              window.Notification.permission === "granted"
            ) {
              void showForegroundBrowserNotification({
                id: incoming.id,
                title: incoming.title,
                message: incoming.message,
                href: incoming.href,
              });
            }
          }
        )
        .subscribe();
    } catch {
      // Ignore realtime setup errors in unit test environments.
    }

    return () => {
      if (channel) {
        void channel.unsubscribe();
      }
    };
  }, [isSignedIn, user?.id, loadNotifications]);

  useEffect(() => {
    if (!toastItem) return;
    const timer = setTimeout(() => setToastItem(null), 8000);
    return () => clearTimeout(timer);
  }, [toastItem]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    function handleMouseDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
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

  if (!isSignedIn || !user) {
    return null;
  }

  const unreadCount = items.filter((i) => !i.is_read).length;

  async function markOneRead(id: string) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, is_read: true } : item))
    );
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", id);
    } catch {
      // Best-effort read persistence
    }
  }

  async function markAllRead() {
    if (!user?.id || unreadCount === 0) return;
    setItems((prev) => prev.map((item) => ({ ...item, is_read: true })));
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", user.id)
        .eq("is_read", false);
    } catch {
      // Best-effort read persistence
    }
  }

  function requestBrowserAlerts() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    setPushError(null);
    // Call requestPermission() synchronously in the tap handler (required for iOS Safari PWAs).
    window.Notification.requestPermission()
      .then(async (res) => {
        setBrowserPermission(res);
        if (res === "granted") {
          const subRes = await subscribeDeviceToWebPush(vapidPublicKey);
          if (subRes.subscribed) {
            setPushSubscribed(true);
          } else if (subRes.reason === "service_worker_unavailable") {
            setPushError(
              "Install app / use production build for closed-app push alerts."
            );
          }
        }
      })
      .catch(() => {
        setPushError("Could not enable notifications on this browser.");
      });
  }

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => {
            setOpen((prev) => {
              const next = !prev;
              if (next) void loadNotifications();
              return next;
            });
          }}
          aria-label={
            unreadCount > 0
              ? `Notifications (${unreadCount} unread)`
              : "Notifications"
          }
          aria-expanded={open}
          aria-haspopup="dialog"
          className="border-border bg-secondary text-brand-navy hover:border-primary/60 focus-visible:ring-ring relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:ring-2 focus-visible:outline-none md:h-9 md:w-9"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="bg-primary text-primary-foreground absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Notifications menu"
            className="border-border bg-card text-card-foreground absolute right-0 z-50 mt-2 w-80 max-w-[92vw] rounded-xl border shadow-lg sm:w-96"
          >
            <div className="border-border flex items-center justify-between border-b px-4 py-3">
              <div>
                <p className="text-sm font-bold">Notifications</p>
                <p className="text-muted-foreground text-xs">
                  Application status &amp; updates
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="text-primary inline-flex items-center gap-1 text-xs font-medium hover:underline"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Mark all read
                </button>
              )}
            </div>

            {iosNeedsInstallForPush ? (
              <div className="border-border bg-secondary/40 flex items-center justify-between gap-2 border-b px-4 py-2 text-xs">
                <span className="text-muted-foreground">
                  On iPhone/iPad, install via{" "}
                  <strong>Add to Home Screen</strong> for mobile push alerts.
                </span>
                <Link
                  href="/install-app"
                  onClick={() => setOpen(false)}
                  className="text-primary shrink-0 font-semibold hover:underline"
                >
                  Install
                </Link>
              </div>
            ) : browserPermission === "default" ? (
              <div className="border-border bg-secondary/40 flex items-center justify-between gap-2 border-b px-4 py-2 text-xs">
                <span className="text-muted-foreground">
                  Enable push alerts (works even when closed)
                </span>
                <button
                  type="button"
                  onClick={requestBrowserAlerts}
                  className="text-primary inline-flex shrink-0 items-center gap-1 font-semibold hover:underline"
                >
                  <BellRing className="h-3 w-3" aria-hidden="true" />
                  Enable
                </button>
              </div>
            ) : browserPermission === "denied" ? (
              <div className="border-border bg-destructive/10 text-destructive border-b px-4 py-2 text-[11px]">
                Push alerts are blocked in browser or device settings.
              </div>
            ) : browserPermission === "granted" &&
              supportsWebPush() &&
              vapidPublicKey &&
              !pushSubscribed ? (
              <div className="border-border bg-secondary/40 flex items-center justify-between gap-2 border-b px-4 py-2 text-xs">
                <span className="text-muted-foreground">
                  Sync this device for background push alerts
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void subscribeDeviceToWebPush(vapidPublicKey).then(
                      (res) => {
                        if (res.subscribed) setPushSubscribed(true);
                      }
                    );
                  }}
                  className="text-primary shrink-0 font-semibold hover:underline"
                >
                  Activate
                </button>
              </div>
            ) : pushSubscribed ? (
              <div className="border-border bg-primary/5 text-primary border-b px-4 py-1.5 text-[11px] font-medium">
                Push alerts enabled on this device
              </div>
            ) : null}

            {pushError && (
              <div className="border-border bg-secondary/50 text-muted-foreground border-b px-4 py-1.5 text-[11px]">
                {pushError}
              </div>
            )}

            <div className="max-h-80 divide-y overflow-y-auto">
              {items.length === 0 ? (
                <p className="text-muted-foreground px-4 py-8 text-center text-xs">
                  No notifications yet. Application updates will appear here.
                </p>
              ) : (
                items.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href || "/my-applications"}
                    onClick={() => {
                      void markOneRead(item.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "hover:bg-secondary/50 block px-4 py-3 transition-colors",
                      !item.is_read && "bg-primary/5"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-foreground text-xs font-semibold">
                        {item.title}
                      </p>
                      {!item.is_read && (
                        <span
                          aria-label="Unread"
                          className="bg-primary mt-1 h-2 w-2 shrink-0 rounded-full"
                        />
                      )}
                    </div>
                    <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                      {item.message}
                    </p>
                    <p className="text-muted-foreground/80 mt-1 text-[10px]">
                      {new Date(item.created_at).toLocaleString("en-IN")}
                    </p>
                  </Link>
                ))
              )}
            </div>

            <div className="border-border border-t px-4 py-2.5 text-center">
              <Link
                href="/my-applications"
                onClick={() => setOpen(false)}
                className="text-primary inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              >
                View My Applications
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </div>

      {toastItem && (
        <div
          role="status"
          aria-live="polite"
          className="border-primary/30 bg-card text-card-foreground fixed right-4 bottom-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border p-4 shadow-xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-primary text-xs font-bold uppercase">
                {toastItem.title}
              </p>
              <p className="text-foreground mt-1 text-xs leading-relaxed">
                {toastItem.message}
              </p>
              <Link
                href={toastItem.href || "/my-applications"}
                onClick={() => {
                  void markOneRead(toastItem.id);
                  setToastItem(null);
                }}
                className="text-primary mt-2 inline-block text-xs font-semibold hover:underline"
              >
                View update →
              </Link>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToastItem(null)}
              className="text-muted-foreground hover:text-foreground rounded p-1"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
