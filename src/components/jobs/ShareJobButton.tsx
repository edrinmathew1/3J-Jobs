"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ShareJobButtonProps {
  title: string;
  url: string;
}

export function ShareJobButton({ title, url }: ShareJobButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Fall back to clipboard copy if user cancels or share fails.
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleShare}
      aria-live="polite"
    >
      {copied ? (
        <>
          <Check className="text-primary h-4 w-4" aria-hidden="true" />
          Link copied
        </>
      ) : (
        <>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Share job
        </>
      )}
    </Button>
  );
}
