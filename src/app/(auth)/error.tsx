"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AuthErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="space-y-4 py-4 text-center">
      <div className="bg-destructive/10 text-destructive mx-auto flex h-12 w-12 items-center justify-center rounded-xl">
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="text-brand-navy text-xl font-bold">Sign-In Unavailable</h1>
      <p className="text-muted-foreground text-sm">
        We couldn&apos;t complete your authentication request right now.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <Button onClick={reset}>Try Again</Button>
        <Link href="/">
          <Button variant="outline">Back Home</Button>
        </Link>
      </div>
    </div>
  );
}
