import { NextResponse, type NextRequest } from "next/server";
import { recordAuditLog } from "@/lib/security/audit";
import { buildCsvDocument } from "@/lib/security/csv";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: staffRow } = await supabase
    .from("staff")
    .select("id, role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!staffRow || !staffRow.is_active) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (staffRow.role === "admin" || staffRow.role === "super_admin") {
    const { data: aal } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") {
      return NextResponse.json({ error: "2FA required" }, { status: 403 });
    }
  }

  const sp = request.nextUrl.searchParams;
  const q = sp.get("q")?.trim() ?? "";
  const jobId = sp.get("jobId")?.trim() ?? "";
  const domainId = sp.get("domainId")?.trim() ?? "";
  const status = sp.get("status")?.trim() ?? "";

  let query = supabase
    .from("applications")
    .select(
      "id, full_name, email, phone, experience_years, qualification, expected_salary, salary_currency, salary_period, status, consent_at, created_at, job:jobs(title), domain:domains(name)"
    )
    .order("created_at", { ascending: false })
    .limit(5000);

  if (jobId) query = query.eq("job_id", jobId);
  if (domainId) query = query.eq("domain_id", domainId);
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
    const safeQ = q.replace(/[,()]/g, " ");
    query = query.or(
      `full_name.ilike.%${safeQ}%,email.ilike.%${safeQ}%,phone.ilike.%${safeQ}%`
    );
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
      r.status,
      r.consent_at,
      r.created_at,
    ])
  );

  await recordAuditLog({
    actorId: user.id,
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
      "Cache-Control": "no-store",
    },
  });
}
