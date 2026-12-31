import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApplicantsWorkspace } from "@/components/admin/ApplicantsWorkspace";
import {
  getCachedCrmDomains,
  getCachedCrmJobOptions,
} from "@/lib/admin/cached-lookups";
import { applicantQuery, parseApplicants } from "@/lib/admin/applicant-query";
import { PAGE_SIZE } from "@/lib/admin/applicant-options";
import { isAdminRole, requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export const metadata: Metadata = {
  title: "Applicants",
};

export const dynamic = "force-dynamic";

export default async function AdminApplicantsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const staff = await requireActiveStaff();
  const params = await searchParams;
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value])
      if (item) sp.append(key, item);
  }
  const filters = parseApplicants(sp);
  const { view, page, order, ...criteria } = filters;
  const db = await createSupabaseServerClient();
  const offset = (page - 1) * PAGE_SIZE;
  const [result, jobs, domains, trash] = await Promise.all([
    applicantQuery(db, filters, true).range(offset, offset + PAGE_SIZE - 1),
    getCachedCrmJobOptions(),
    getCachedCrmDomains(),
    db
      .from("applications")
      .select("id", { count: "exact", head: true })
      .not("deleted_at", "is", null),
  ]);
  const total = result.count ?? 0;
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (page > last && (!result.error || result.error.code === "PGRST103")) {
    sp.set("page", String(last));
    redirect("/admin/applicants?" + sp);
  }
  if (result.error || trash.error)
    throw new Error("Unable to load applicant totals");
  const trashCount = trash.count;
  const apps = (result.data ?? []).map(
    ({
      id,
      full_name,
      email,
      phone,
      experience_years,
      expected_salary,
      salary_currency,
      salary_period,
      qualification,
      status,
      created_at,
      job_id,
      job_title,
      domain_id,
      domain_name,
    }) => ({
      id,
      full_name,
      email,
      phone,
      experience_years,
      expected_salary,
      salary_currency,
      salary_period,
      qualification,
      status,
      created_at,
      job: { id: job_id, title: job_title },
      domain: { id: domain_id, name: domain_name },
    })
  );
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Applicants</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Multi-filter candidates across domains, statuses, and roles, review
          resumes, and export CSV.
        </p>
      </div>

      <div className="border-border flex items-center gap-2 border-b pb-3">
        <Link
          href="/admin/applicants"
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            view === "active"
              ? "bg-secondary text-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Active Applicants
        </Link>
        <Link
          href="/admin/applicants?view=trash"
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            view === "trash"
              ? "bg-secondary text-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Trash ({trashCount ?? 0})
        </Link>
      </div>

      <ApplicantsWorkspace
        key={view + page}
        initialRows={apps}
        total={total}
        page={page}
        initialOrder={order}
        jobs={jobs}
        domains={domains}
        initialFilters={criteria}
        view={view}
        canPermanentDelete={isAdminRole(staff.role)}
      />
    </div>
  );
}
