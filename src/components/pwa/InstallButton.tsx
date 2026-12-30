"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Download, ShieldCheck, X } from "lucide-react";
import { IOSInstallModal } from "@/components/pwa/IOSInstallModal";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

type InstallMode = "hidden" | "chromium" | "ios" | "unsupported";

function trackInstallEvent(detail: {
  platform: "chromium" | "ios";
  outcome: "accepted" | "dismissed" | "opened_modal";
}) {
  try {
    window.dispatchEvent(new CustomEvent("3j:pwa-install", { detail }));
    const win = window as unknown as {
      gtag?: (
        command: string,
        eventName: string,
        params: Record<string, string>
      ) => void;
    };
    win.gtag?.("event", "pwa_install", detail);
  } catch {
    // Ignore analytics errors.
  }
}

function isIosBrowser(userAgent: string): boolean {
  return /iphone|ipad|ipod/i.test(userAgent);
}

interface InstallButtonProps {
  variant?: "header" | "hero" | "mobile";
  buttonVariant?: "default" | "outline";
  className?: string;
}

export function InstallButton({
  variant = "header",
  buttonVariant = "outline",
  className,
}: InstallButtonProps) {
  const [mode, setMode] = useState<InstallMode>("hidden");
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [iosModalOpen, setIosModalOpen] = useState(false);
  const [chromiumNoticeOpen, setChromiumNoticeOpen] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;

    if (isStandalone) {
      setMode("hidden");
      return;
    }

    if (isIosBrowser(window.navigator.userAgent)) {
      setMode("ios");
    } else {
      setMode("unsupported");
    }

    function handleBeforeInstallPrompt(event: Event) {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setMode("chromium");
    }

    function handleAppInstalled() {
      setDeferredPrompt(null);
      setMode("hidden");
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (mode === "hidden") {
    return null;
  }

  async function handleInstallClick() {
    if (mode === "chromium" && deferredPrompt) {
      setChromiumNoticeOpen(true);
      return;
    }

    if (mode === "ios") {
      trackInstallEvent({ platform: "ios", outcome: "opened_modal" });
      setIosModalOpen(true);
    }
  }

  async function confirmChromiumInstall() {
    if (!deferredPrompt) return;
    setChromiumNoticeOpen(false);
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    trackInstallEvent({ platform: "chromium", outcome: choice.outcome });
    setDeferredPrompt(null);
    if (choice.outcome === "accepted") {
      setMode("hidden");
    }
  }

  if (mode === "unsupported") {
    if (variant === "header") {
      return null;
    }
    if (variant === "mobile") {
      return (
        <Button
          type="button"
          variant={buttonVariant}
          size="default"
          className={className}
          onClick={() => {
            window.alert(
              "To install this app, open the site in Chrome or Safari and use the browser's 'Add to Home Screen' / 'Install app' menu."
            );
          }}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download App
        </Button>
      );
    }
    return (
      <span className="text-muted-foreground inline-flex min-h-9 items-center text-xs">
        Open in Chrome / Safari to install
      </span>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant={buttonVariant}
        size={variant === "hero" ? "sm" : "sm"}
        onClick={handleInstallClick}
        className={className}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        Download App
      </Button>
      <IOSInstallModal
        open={iosModalOpen}
        onClose={() => setIosModalOpen(false)}
      />
      {chromiumNoticeOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-4 sm:items-center"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setChromiumNoticeOpen(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="pwa-install-privacy-title"
              className="border-border bg-card text-card-foreground w-full max-w-md rounded-2xl border p-5 shadow-xl sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    className="text-primary h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <h2
                    id="pwa-install-privacy-title"
                    className="text-brand-navy text-lg font-bold"
                  >
                    Install 3J Jobs App
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close install notice"
                  onClick={() => setChromiumNoticeOpen(false)}
                  className="border-border text-muted-foreground hover:text-foreground inline-flex h-10 w-10 items-center justify-center rounded-md border"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="text-muted-foreground mt-3 space-y-2 text-xs leading-relaxed sm:text-sm">
                <p>
                  Installing adds{" "}
                  <strong className="text-foreground">3J Jobs</strong> to your
                  device for faster access.
                </p>
                <p>
                  Offline storage caches only public job pages and the app
                  shell. Your resumes, applications, and signed download links
                  are never stored in offline cache. Essential security cookies
                  and submitted data are handled under India&apos;s DPDP Act
                  2023 (
                  <Link
                    href="/privacy"
                    onClick={() => setChromiumNoticeOpen(false)}
                    className="text-primary font-medium hover:underline"
                  >
                    Privacy Policy
                  </Link>
                  ).
                </p>
              </div>

              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setChromiumNoticeOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => void confirmChromiumInstall()}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Continue &amp; Install
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
