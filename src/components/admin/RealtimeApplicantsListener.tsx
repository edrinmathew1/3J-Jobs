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
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        router.refresh();
      }, 350);
    };

    try {
      const supabase = createSupabaseBrowserClient();
      channel = supabase
        .channel("crm-applications-realtime")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "applications" },
          scheduleRefresh
        )
        .on(
          "postgres_changes",
          { event: "DELETE", schema: "public", table: "applications" },
          scheduleRefresh
        )
        .subscribe();
    } catch {
      // Ignore if public Supabase env vars are missing in test environments
    }

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      if (channel) {
        void channel.unsubscribe();
      }
    };
  }, [router]);

  return null;
}
