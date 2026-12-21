"use client";

import { Button } from "@/components/ui/button";

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="text-brand-navy text-2xl font-bold">
        Something went wrong
      </h1>
      <p className="text-muted-foreground mt-2 max-w-md text-sm">
        We encountered an unexpected error loading this page. Please try again.
      </p>
      <div className="mt-6">
        <Button onClick={reset}>Try Again</Button>
      </div>
    </div>
  );
}
