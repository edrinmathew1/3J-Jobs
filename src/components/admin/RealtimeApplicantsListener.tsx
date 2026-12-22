"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/**
 * Silently listens for live application changes via Supabase Realtime
 * and refreshes Server Components without rendering any status banner.
 */
export function RealtimeApplicantsListener() {
  const router = useRouter();

  useEffect(() => {
    let channel: ReturnType<
      ReturnType<typeof createSupabaseBrowserClient>["channel"]
    > | null = null;

    try {
      const supabase = createSupabaseBrowserClient();
      channel = supabase
        .channel("crm-applications-realtime")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "applications" },
          () => {
            router.refresh();
          }
        )
        .subscribe();
    } catch {
      // Ignore if public Supabase env vars are missing in test environments
    }

    return () => {
      if (channel) {
        void channel.unsubscribe();
      }
    };
  }, [router]);

  return null;
}
