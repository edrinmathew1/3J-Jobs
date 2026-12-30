"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { signOutAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { unsubscribeDeviceFromWebPush } from "@/lib/pwa/push-client";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export async function clearPwaRuntimeCaches(): Promise<void> {
  if (typeof window === "undefined") return;

  await unsubscribeDeviceFromWebPush();

  try {
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "CLEAR_RUNTIME_CACHES",
      });
    }
    if ("caches" in window) {
      const keys = await window.caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("3j-public-jobs"))
          .map((key) => window.caches.delete(key))
      );
    }
  } catch {
    // Ignore cache API errors on sign-out.
  }
}

export function SignOutButton() {
  const [isPending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      await clearPwaRuntimeCaches();
      try {
        await createSupabaseBrowserClient().auth.signOut();
      } catch {
        await signOutAction();
        return;
      }
      window.location.assign("/");
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={isPending}
      onClick={handleSignOut}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      {isPending ? "Signing out..." : "Sign Out"}
    </Button>
  );
}
