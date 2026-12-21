"use client";

import { useEffect, useRef } from "react";
import { ShieldCheck } from "lucide-react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
          theme?: "light" | "dark";
        }
      ) => string;
      remove: (widgetId: string) => void;
    };
  }
}

interface TurnstileWidgetProps {
  siteKey?: string;
  onToken: (token: string) => void;
}

const TEST_SITE_KEY = "1x00000000000000000000AA";

export function TurnstileWidget({ siteKey, onToken }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  const isRealKey = Boolean(siteKey && siteKey !== TEST_SITE_KEY);

  useEffect(() => {
    if (!isRealKey || !siteKey) {
      return;
    }

    let cancelled = false;

    const mountWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        window.turnstile.remove(widgetIdRef.current);
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "light",
        callback: (token) => onToken(token),
        "expired-callback": () => onToken(""),
        "error-callback": () => onToken(""),
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      const existingScript = document.querySelector(
        'script[data-turnstile="true"]'
      );
      if (!existingScript) {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.dataset.turnstile = "true";
        script.onload = mountWidget;
        document.head.appendChild(script);
      } else {
        existingScript.addEventListener("load", mountWidget);
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [isRealKey, siteKey, onToken]);

  if (!isRealKey) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-blue-200/70 bg-white/60 px-3 py-2 text-xs text-slate-600">
        <ShieldCheck className="text-primary h-4 w-4" aria-hidden="true" />
        <span>Cloudflare Turnstile protection active (dev test mode)</span>
      </div>
    );
  }

  return <div ref={containerRef} className="min-h-[65px]" />;
}
