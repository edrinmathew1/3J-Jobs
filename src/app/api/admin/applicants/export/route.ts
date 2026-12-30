import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { parseMultiParam } from "@/lib/admin/filters";
import { verifyActiveStaffApiRequest } from "@/lib/auth/staff";
import { recordAuditLog } from "@/lib/security/audit";
import { buildCsvDocument } from "@/lib/security/csv";
import { sanitizeFilterSearch } from "@/lib/security/redact";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ApplicationStatus } from "@/lib/supabase/database.types";
import { APPLICATION_STATUSES } from "@/lib/validation/crm";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export async function GET(request: NextRequest) {
  const auth = await verifyActiveStaffApiRequest();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = await createSupabaseServerClient();
  const sp = request.nextUrl.searchParams;
  const view = sp.get("view") === "trash" ? "trash" : "active";
  const q = sp.get("q")?.trim() ?? "";
  const jobIds = parseMultiParam(sp.getAll("jobId")).filter(
    (id) => uuidSchema.safeParse(id).success
  );
  const domainIds = parseMultiParam(sp.getAll("domainId")).filter(
    (id) => uuidSchema.safeParse(id).success
  );
  const statuses = parseMultiParam(sp.getAll("status")).filter(
    (s): s is ApplicationStatus =>
      (APPLICATION_STATUSES as readonly string[]).includes(s)
  );
  const expMin = sp.get("expMin")?.trim() ?? "";
  const from = sp.get("from")?.trim() ?? "";
  const to = sp.get("to")?.trim() ?? "";

  let query = supabase
    .from("applications")
    .select(
      "id, full_name, email, phone, experience_years, qualification, expected_salary, salary_currency, salary_period, additional_remarks, status, consent_at, created_at, job:jobs(title), domain:domains(name)"
    )
    .order("created_at", { ascending: false })
    .limit(5000);

  if (view === "trash") {
    query = query.not("deleted_at", "is", null);
  } else {
    query = query.is("deleted_at", null);
  }

  if (jobIds.length > 0) {
    query = query.in("job_id", jobIds);
  }
  if (domainIds.length > 0) {
    query = query.in("domain_id", domainIds);
  }
  if (statuses.length > 0) {
    query = query.in("status", statuses);
  }
  if (expMin && !Number.isNaN(Number(expMin))) {
    query = query.gte("experience_years", Number(expMin));
  }
  if (from) query = query.gte("created_at", `${from}T00:00:00Z`);
  if (to) query = query.lte("created_at", `${to}T23:59:59Z`);
  if (q) {
    const safeQ = sanitizeFilterSearch(q);
    if (safeQ) {
      query = query.or(
        `full_name.ilike.%${safeQ}%,email.ilike.%${safeQ}%,phone.ilike.%${safeQ}%`
      );
    }
  }

  const { data: rows, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }

  const typed = (rows ?? []) as unknown as Array<{
    id: string;
    full_name: string;
    email: string;
    phone: string;
    experience_years: number;
    qualification: string;
    expected_salary: number | null;
    salary_currency: string;
    salary_period: string;
    additional_remarks: string | null;
    status: string;
    consent_at: string;
    created_at: string;
    job: { title: string } | null;
    domain: { name: string } | null;
  }>;

  const csv = buildCsvDocument(
    [
      "Application ID",
      "Full Name",
      "Email",
      "Phone",
      "Job Title",
      "Domain",
      "Experience (Years)",
      "Qualification",
      "Expected Salary",
      "Currency",
      "Period",
      "Additional Remarks",
      "Pipeline Status",
      "Consent Timestamp",
      "Applied At",
    ],
    typed.map((r) => [
      r.id,
      r.full_name,
      r.email,
      r.phone,
      r.job?.title ?? "",
      r.domain?.name ?? "",
      r.experience_years,
      r.qualification,
      r.expected_salary ?? "",
      r.salary_currency,
      r.salary_period,
      r.additional_remarks ?? "",
      r.status,
      r.consent_at,
      r.created_at,
    ])
  );

  await recordAuditLog({
    actorId: auth.staff.userId,
    action: "applicants_exported_csv",
    entity: "applications",
    metadata: { row_count: typed.length },
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="3j-applicants.csv"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
