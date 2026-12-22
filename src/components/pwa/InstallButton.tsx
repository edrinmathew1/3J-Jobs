"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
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
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      trackInstallEvent({ platform: "chromium", outcome: choice.outcome });
      setDeferredPrompt(null);
      if (choice.outcome === "accepted") {
        setMode("hidden");
      }
      return;
    }

    if (mode === "ios") {
      trackInstallEvent({ platform: "ios", outcome: "opened_modal" });
      setIosModalOpen(true);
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
    </>
  );
}
