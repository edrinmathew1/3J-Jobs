import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import {
  ApplicantsWorkspace,
  type ApplicantListRow,
} from "@/components/admin/ApplicantsWorkspace";
import {
  getCachedCrmDomains,
  getCachedCrmJobOptions,
} from "@/lib/admin/cached-lookups";
import { parseMultiParam } from "@/lib/admin/filters";
import { isAdminRole, requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { APPLICATION_STATUSES } from "@/lib/validation/crm";

const uuidSchema = z.string().uuid();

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
  const view = params.view === "trash" ? "trash" : "active";
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const jobIds = parseMultiParam(params.jobId).filter(
    (id) => uuidSchema.safeParse(id).success
  );
  const domainIds = parseMultiParam(params.domainId).filter(
    (id) => uuidSchema.safeParse(id).success
  );
  const statuses = parseMultiParam(params.status).filter((s) =>
    (APPLICATION_STATUSES as readonly string[]).includes(s)
  );
  const expMin = typeof params.expMin === "string" ? params.expMin.trim() : "";
  const from = typeof params.from === "string" ? params.from.trim() : "";
  const to = typeof params.to === "string" ? params.to.trim() : "";

  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("applications")
    .select(
      "id, full_name, email, phone, experience_years, expected_salary, salary_currency, salary_period, qualification, status, created_at, job:jobs(id, title), domain:domains(id, name)"
    )
    .order("created_at", { ascending: false })
    .limit(500);

  if (view === "trash") {
    query = query.not("deleted_at", "is", null);
  } else {
    query = query.is("deleted_at", null);
  }

  const [{ data: apps }, jobs, domains, { count: trashCount }] =
    await Promise.all([
      query,
      getCachedCrmJobOptions(),
      getCachedCrmDomains(),
      supabase
        .from("applications")
        .select("id", { count: "exact", head: true })
        .not("deleted_at", "is", null),
    ]);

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
        initialRows={(apps ?? []) as unknown as ApplicantListRow[]}
        jobs={jobs}
        domains={domains}
        initialFilters={{
          q,
          jobIds,
          domainIds,
          statuses,
          expMin,
          from,
          to,
        }}
        view={view}
        canPermanentDelete={isAdminRole(staff.role)}
      />
    </div>
  );
}
