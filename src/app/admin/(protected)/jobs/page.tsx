import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  JobsWorkspace,
  type CrmJobRow,
} from "@/components/admin/JobsWorkspace";
import { Button } from "@/components/ui/button";
import { getCachedCrmDomains } from "@/lib/admin/cached-lookups";
import { parseMultiParam } from "@/lib/admin/filters";
import { isAdminRole, requireActiveStaff } from "@/lib/auth/staff";
import type { JobStatus } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { JOB_STATUSES } from "@/lib/validation/crm";

export const metadata: Metadata = {
  title: "Jobs",
};

export const dynamic = "force-dynamic";

export default async function AdminJobsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const staff = await requireActiveStaff();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const statusFilters = parseMultiParam(params.status).filter(
    (s): s is JobStatus => (JOB_STATUSES as readonly string[]).includes(s)
  );
  const domainFilters = parseMultiParam(params.domainId);

  const supabase = await createSupabaseServerClient();

  const [{ data: jobs }, { data: rpcCounts, error: rpcErr }, domains] =
    await Promise.all([
      supabase
        .from("jobs")
        .select(
          "id, title, slug, location, status, closing_date, openings, experience_min, created_at, domain:domains(id, name)"
        )
        .order("created_at", { ascending: false }),
      supabase.rpc("get_application_counts_by_job"),
      getCachedCrmDomains(),
    ]);

  const countByJob = new Map<string, number>();
  if (!rpcErr && Array.isArray(rpcCounts)) {
    for (const row of rpcCounts) {
      countByJob.set(row.job_id, Number(row.total_count ?? 0));
    }
  } else {
    const { data: fallbackRows } = await supabase
      .from("applications")
      .select("job_id")
      .is("deleted_at", null)
      .limit(2000);
    for (const row of fallbackRows ?? []) {
      countByJob.set(row.job_id, (countByJob.get(row.job_id) ?? 0) + 1);
    }
  }

  const rawRows = (jobs ?? []) as unknown as Array<{
    id: string;
    title: string;
    slug: string;
    location: string;
    status: JobStatus;
    closing_date: string | null;
    openings: number;
    experience_min: number;
    created_at: string;
    domain: { id: string; name: string } | null;
  }>;

  const initialJobs: CrmJobRow[] = rawRows.map((job) => ({
    ...job,
    applicantCount: countByJob.get(job.id) ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Job postings</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Publish or update roles — changes go live on the careers portal
            immediately.
          </p>
        </div>
        <Link href="/admin/jobs/new">
          <Button>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New job
          </Button>
        </Link>
      </div>

      <JobsWorkspace
        initialJobs={initialJobs}
        domains={domains}
        canDelete={isAdminRole(staff.role)}
        initialQuery={q}
        initialStatuses={statusFilters}
        initialDomainIds={domainFilters}
      />
    </div>
  );
}
