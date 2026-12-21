import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { JobsTableActions } from "@/components/admin/JobsTableActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { isAdminRole, requireActiveStaff } from "@/lib/auth/staff";
import type { JobStatus } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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
  const statusFilter =
    typeof params.status === "string" ? params.status.trim() : "";

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("jobs")
    .select(
      "id, title, slug, location, status, closing_date, openings, created_at, domain:domains(name)"
    )
    .order("created_at", { ascending: false });

  if (
    statusFilter === "draft" ||
    statusFilter === "published" ||
    statusFilter === "closed" ||
    statusFilter === "archived"
  ) {
    query = query.eq("status", statusFilter);
  }
  if (q) {
    query = query.ilike("title", `%${q}%`);
  }

  const [{ data: jobs }, { data: appCounts }] = await Promise.all([
    query,
    supabase.from("applications").select("job_id"),
  ]);

  const countByJob = new Map<string, number>();
  for (const row of appCounts ?? []) {
    countByJob.set(row.job_id, (countByJob.get(row.job_id) ?? 0) + 1);
  }

  const rows = (jobs ?? []) as unknown as Array<{
    id: string;
    title: string;
    slug: string;
    location: string;
    status: JobStatus;
    closing_date: string | null;
    openings: number;
    created_at: string;
    domain: { name: string } | null;
  }>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Job Postings</h1>
          <p className="text-muted-foreground text-sm">
            Create, edit, publish, close, or duplicate jobs. Publishing updates
            the public site immediately.
          </p>
        </div>
        <Link href="/admin/jobs/new">
          <Button>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Job
          </Button>
        </Link>
      </div>

      <form
        method="GET"
        action="/admin/jobs"
        className="border-border bg-card flex flex-wrap items-center gap-3 rounded-xl border p-3"
      >
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search job title..."
          className="border-input bg-background h-10 min-w-[200px] flex-1 rounded-md border px-3 text-sm"
        />
        <select
          name="status"
          defaultValue={statusFilter}
          aria-label="Filter by status"
          className="border-input bg-background h-10 rounded-md border px-3 text-sm"
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="closed">Closed</option>
          <option value="archived">Archived</option>
        </select>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-border bg-muted/40 text-muted-foreground border-b text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Domain</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Applicants</th>
                  <th className="px-4 py-3">Closing</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="text-muted-foreground px-4 py-8 text-center"
                    >
                      No job postings found.
                    </td>
                  </tr>
                ) : (
                  rows.map((job) => (
                    <tr key={job.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/jobs/${job.id}`}
                          className="hover:text-primary font-semibold hover:underline"
                        >
                          {job.title}
                        </Link>
                        <p className="text-muted-foreground text-xs">
                          {job.location} • {job.openings} open
                        </p>
                      </td>
                      <td className="text-muted-foreground px-4 py-3">
                        {job.domain?.name ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            job.status === "published"
                              ? "default"
                              : job.status === "closed"
                                ? "destructive"
                                : "secondary"
                          }
                          className="uppercase"
                        >
                          {job.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/applicants?jobId=${job.id}`}
                          className="text-primary font-semibold hover:underline"
                        >
                          {countByJob.get(job.id) ?? 0}
                        </Link>
                      </td>
                      <td className="text-muted-foreground px-4 py-3 text-xs">
                        {job.closing_date ?? "Open"}
                      </td>
                      <td className="px-4 py-3">
                        <JobsTableActions
                          jobId={job.id}
                          status={job.status}
                          canDelete={isAdminRole(staff.role)}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
