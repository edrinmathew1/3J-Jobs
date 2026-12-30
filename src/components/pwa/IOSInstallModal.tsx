"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Check, PlusSquare, Share, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface IOSInstallModalProps {
  open: boolean;
  onClose: () => void;
}

export function IOSInstallModal({ open, onClose }: IOSInstallModalProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-4 sm:items-center"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ios-install-title"
        className="border-border bg-card text-card-foreground w-full max-w-md rounded-2xl border p-5 shadow-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="ios-install-title"
              className="text-brand-navy text-lg font-bold"
            >
              Install 3J Jobs on iPhone / iPad
            </h2>
            <p className="text-muted-foreground mt-1 text-xs sm:text-sm">
              Follow these three quick steps in Safari:
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="border-border text-muted-foreground hover:text-foreground inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ol className="mt-5 space-y-3 text-sm">
          <li className="border-border bg-muted/60 flex items-center gap-3 rounded-xl border p-3">
            <span className="bg-primary text-primary-foreground flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
              <Share className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold">1. Tap Share</p>
              <p className="text-muted-foreground text-xs">
                Tap the Share button in Safari&apos;s toolbar.
              </p>
            </div>
          </li>

          <li className="border-border bg-muted/60 flex items-center gap-3 rounded-xl border p-3">
            <span className="bg-primary text-primary-foreground flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
              <PlusSquare className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold">2. Add to Home Screen</p>
              <p className="text-muted-foreground text-xs">
                Scroll down the share sheet and select &ldquo;Add to Home
                Screen&rdquo;.
              </p>
            </div>
          </li>

          <li className="border-border bg-muted/60 flex items-center gap-3 rounded-xl border p-3">
            <span className="bg-primary text-primary-foreground flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
              <Check className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold">3. Tap Add</p>
              <p className="text-muted-foreground text-xs">
                Confirm by tapping &ldquo;Add&rdquo; in the top-right corner.
              </p>
            </div>
          </li>
        </ol>

        <div className="border-border bg-secondary/40 mt-4 rounded-xl border p-3 text-xs">
          <p className="text-foreground flex items-center gap-1.5 font-semibold">
            <ShieldCheck
              className="text-primary h-3.5 w-3.5"
              aria-hidden="true"
            />
            App Storage &amp; Data Notice
          </p>
          <p className="text-muted-foreground mt-1 leading-relaxed">
            Installing caches only public job pages and the app shell offline.
            Resumes, personal profile data, and signed URLs are never cached
            offline. Review our{" "}
            <Link
              href="/privacy"
              onClick={onClose}
              className="text-primary font-medium hover:underline"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>

        <div className="mt-4">
          <Button type="button" onClick={onClose} className="h-11 w-full">
            Got It
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
