import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import { recordAuditLog } from "@/lib/security/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function constantTimeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * DPDP Act 2023 retention cleanup: purges rejected applications and their
 * private resume files older than REJECTED_RETENTION_MONTHS (default 12).
 */
export async function POST(request: NextRequest) {
  const env = getServerEnv();
  if (!env.CRON_SECRET) {
    return NextResponse.json(
      { error: "CRON_SECRET not configured" },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token || !constantTimeMatch(token, env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - env.REJECTED_RETENTION_MONTHS);

  const admin = createSupabaseAdminClient();
  const { data: expiredApps, error: fetchErr } = await admin
    .from("applications")
    .select("id, resume_path")
    .eq("status", "rejected")
    .lt("updated_at", cutoff.toISOString())
    .limit(500);

  if (fetchErr) {
    return NextResponse.json({ error: "Query failed" }, { status: 500 });
  }

  const targets = expiredApps ?? [];
  const resumePaths = targets
    .map((a) => a.resume_path)
    .filter((p): p is string => Boolean(p && p.length > 0));

  if (resumePaths.length > 0) {
    await admin.storage.from("resumes").remove(resumePaths);
  }

  if (targets.length > 0) {
    await admin
      .from("applications")
      .delete()
      .in(
        "id",
        targets.map((t) => t.id)
      );
  }

  await recordAuditLog({
    actorId: null,
    action: "dpdp_retention_purge",
    entity: "applications",
    metadata: {
      deleted_count: targets.length,
      resumes_removed: resumePaths.length,
      retention_months: env.REJECTED_RETENTION_MONTHS,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      deletedApplications: targets.length,
      removedResumes: resumePaths.length,
    },
    { status: 200 }
  );
}
