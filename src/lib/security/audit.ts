import "server-only";
import { after } from "next/server";
import { getClientIp } from "@/lib/security/origin";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

export interface AuditLogInput {
  actorId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: Json;
}

/**
 * Write an immutable entry to public.audit_log via service_role.
 * Never store raw candidate resumes, phone numbers, or emails in metadata.
 */
export async function recordAuditLog(params: AuditLogInput): Promise<void> {
  try {
    const admin = createSupabaseAdminClient();
    const ip = await getClientIp();
    await admin.from("audit_log").insert({
      actor_id: params.actorId,
      action: params.action,
      entity: params.entity,
      entity_id: params.entityId ?? null,
      metadata: params.metadata ?? {},
      ip,
    });
  } catch {
    // Do not crash user-facing mutations if secondary audit IP lookup fails,
    // though primary inserts should succeed whenever DB is reachable.
  }
}

/**
 * Schedule audit logging via Next.js `after()` so UI responses return without
 * waiting on the secondary database round-trip while Vercel keeps work alive.
 */
export function recordAuditLogDeferred(params: AuditLogInput): void {
  try {
    after(async () => {
      await recordAuditLog(params);
    });
  } catch {
    void recordAuditLog(params);
  }
}
