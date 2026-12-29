"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cookie, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

const CONSENT_STORAGE_KEY = "3j_cookie_consent_v1";

export function CookieConsentBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (pathname?.startsWith("/admin")) {
      setVisible(false);
      return;
    }

    try {
      const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      // Ignore storage failures in restricted contexts.
    }
  }, [pathname]);

  function handleChoice(choice: "accepted" | "essential") {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
      document.cookie = `3j_cookie_consent=${choice}; path=/; max-age=15552000; SameSite=Lax`;
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
  }

  if (!visible || pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <aside
      role="region"
      aria-label="Cookie and data privacy notice"
      className="border-border bg-card/95 text-card-foreground fixed bottom-4 left-4 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border p-4 shadow-xl backdrop-blur-sm"
    >
      <div className="flex items-start gap-3">
        <div className="bg-primary/10 text-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
          <Cookie className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="space-y-2 text-xs">
          <p className="text-foreground text-sm font-semibold">
            Cookies &amp; Candidate Data Notice
          </p>
          <p className="text-muted-foreground leading-relaxed">
            We use essential session/security cookies (authentication, CSRF,
            Cloudflare Turnstile) and store your application/profile data under{" "}
            <span className="text-foreground font-medium">
              India&apos;s DPDP Act 2023
            </span>
            . See our{" "}
            <Link
              href="/privacy"
              className="text-primary font-medium hover:underline"
            >
              Privacy Policy
            </Link>
            .
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              onClick={() => handleChoice("accepted")}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Accept All
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleChoice("essential")}
            >
              Essential Only
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
