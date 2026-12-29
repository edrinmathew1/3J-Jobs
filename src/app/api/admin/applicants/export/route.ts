import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifyActiveStaffApiRequest } from "@/lib/auth/staff";
import { recordAuditLog } from "@/lib/security/audit";
import { buildCsvDocument } from "@/lib/security/csv";
import { sanitizeFilterSearch } from "@/lib/security/redact";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export async function GET(request: NextRequest) {
  const auth = await verifyActiveStaffApiRequest();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = await createSupabaseServerClient();
  const sp = request.nextUrl.searchParams;
  const q = sp.get("q")?.trim() ?? "";
  const jobId = sp.get("jobId")?.trim() ?? "";
  const domainId = sp.get("domainId")?.trim() ?? "";
  const status = sp.get("status")?.trim() ?? "";

  let query = supabase
    .from("applications")
    .select(
      "id, full_name, email, phone, experience_years, qualification, expected_salary, salary_currency, salary_period, additional_remarks, status, consent_at, created_at, job:jobs(title), domain:domains(name)"
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(5000);

  if (jobId && uuidSchema.safeParse(jobId).success) {
    query = query.eq("job_id", jobId);
  }
  if (domainId && uuidSchema.safeParse(domainId).success) {
    query = query.eq("domain_id", domainId);
  }
  if (
    status === "new" ||
    status === "reviewed" ||
    status === "shortlisted" ||
    status === "interview" ||
    status === "offered" ||
    status === "hired" ||
    status === "rejected"
  ) {
    query = query.eq("status", status);
  }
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
