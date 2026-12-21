"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function RealtimeApplicantsListener() {
  const router = useRouter();
  const [liveCount, setLiveCount] = useState(0);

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
          { event: "INSERT", schema: "public", table: "applications" },
          () => {
            setLiveCount((c) => c + 1);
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

  if (liveCount === 0) {
    return (
      <div className="border-border bg-card text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs">
        <span
          className="h-2 w-2 rounded-full bg-emerald-500"
          aria-hidden="true"
        />
        Realtime live
      </div>
    );
  }

  return (
    <div
      role="status"
      className="border-primary/40 bg-secondary text-primary inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold"
    >
      <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
      {liveCount} new {liveCount === 1 ? "application" : "applications"}{" "}
      received
    </div>
  );
}
