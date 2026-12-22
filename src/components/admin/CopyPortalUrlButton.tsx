"use client";

import { useState } from "react";

export function CopyPortalUrlButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="text-primary shrink-0 text-xs font-medium hover:underline"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
