import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { applicantQuery, parseApplicants } from "@/lib/admin/applicant-query";
import { allFields, csvFields, PAGE_SIZE } from "@/lib/admin/applicant-options";
import { parseMultiParam } from "@/lib/admin/filters";
import { verifyActiveStaffApiRequest } from "@/lib/auth/staff";
import { recordAuditLog } from "@/lib/security/audit";
import { sanitizeCsvCell } from "@/lib/security/csv";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function options(sp: URLSearchParams) {
  const fields = sp.has("fields")
    ? z
        .array(z.enum(allFields))
        .min(1)
        .parse(parseMultiParam(sp.getAll("fields")))
    : allFields;
  const ids = sp.has("ids")
    ? z
        .array(z.uuid())
        .min(1)
        .max(PAGE_SIZE)
        .parse(parseMultiParam(sp.getAll("ids")))
    : [];
  const limit = sp.has("limit")
    ? z.coerce.number().int().positive().parse(sp.get("limit"))
    : Infinity;
  return { fields, ids, limit, filters: parseApplicants(sp) };
}

export async function GET(request: NextRequest) {
  const auth = await verifyActiveStaffApiRequest();
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  let config;
  try {
    config = options(request.nextUrl.searchParams);
  } catch {
    return NextResponse.json(
      { error: "Invalid export options" },
      { status: 400 }
    );
  }
  const { fields, ids, limit, filters } = config;
  const db = await createSupabaseServerClient();
  const snapshot = new Date().toISOString();
  let offset = (filters.page - 1) * PAGE_SIZE;
  let remaining = limit;
  let firstBatch = true;
  async function batch() {
    let query = applicantQuery(db, filters, firstBatch).lte(
      "created_at",
      snapshot
    );
    if (ids.length) query = query.in("id", ids);
    const { data, count, error } = await query.range(
      offset,
      offset + Math.min(500, remaining) - 1
    );
    if (error || (firstBatch && count === null))
      throw new Error("Export query failed");
    offset += data.length;
    remaining = firstBatch
      ? Math.min(remaining - data.length, (count ?? 0) - offset)
      : remaining - data.length;
    firstBatch = false;
    if (!data.length && remaining > 0) throw new Error("Incomplete export");
    return data.map((row) =>
      fields.map((field) => sanitizeCsvCell(row[field])).join(",")
    );
  }
  const first = await batch().catch(() => null);
  if (!first)
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  const encoder = new TextEncoder();
  let pending: string[] | null = first;
  let exported = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const header = pending
        ? [fields.map((field) => sanitizeCsvCell(csvFields[field])).join(",")]
        : [];
      const lines = pending ?? (await batch());
      pending = null;
      exported += lines.length;
      controller.enqueue(
        encoder.encode([...header, ...lines].join("\r\n") + "\r\n")
      );
      if (remaining <= 0) {
        await recordAuditLog({
          actorId: auth.staff.userId,
          action: "applicants_exported_csv",
          entity: "applications",
          metadata: { row_count: exported, fields, view: filters.view },
        });
        controller.close();
      }
    },
  });
  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="3j-applicants.csv"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
