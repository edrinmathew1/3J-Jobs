"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminProtectedError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="border-border bg-card mx-auto max-w-md rounded-xl border p-8 text-center">
      <div className="bg-destructive/10 text-destructive mx-auto flex h-12 w-12 items-center justify-center rounded-xl">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-xl font-bold">Unable to load CRM view</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        An error occurred loading this CRM module. Try again or return to the
        dashboard.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Button onClick={reset}>Retry</Button>
        <Link href="/admin">
          <Button variant="outline">Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
