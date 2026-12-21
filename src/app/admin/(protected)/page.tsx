import type { Metadata } from "next";
import Link from "next/link";
import { Briefcase, CalendarCheck, Inbox, Users } from "lucide-react";
import { RealtimeApplicantsListener } from "@/components/admin/RealtimeApplicantsListener";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireActiveStaff } from "@/lib/auth/staff";
import type { ApplicationStatus } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { APPLICATION_STATUSES } from "@/lib/validation/crm";

export const metadata: Metadata = {
  title: "Dashboard",
};

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requireActiveStaff();
  const supabase = await createSupabaseServerClient();

  const todayIso = new Date().toISOString().slice(0, 10);

  const [{ data: jobs }, { data: applications }] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, title, status, closing_date")
      .order("created_at", { ascending: false }),
    supabase
      .from("applications")
      .select("id, job_id, full_name, email, status, created_at")
      .order("created_at", { ascending: false }),
  ]);

  const allJobs = jobs ?? [];
  const allApps = applications ?? [];

  const openJobsCount = allJobs.filter(
    (j) =>
      j.status === "published" &&
      (!j.closing_date || j.closing_date >= todayIso)
  ).length;
  const newTodayCount = allApps.filter((a) =>
    a.created_at.startsWith(todayIso)
  ).length;

  const pipelineCounts = new Map<ApplicationStatus, number>();
  for (const s of APPLICATION_STATUSES) {
    pipelineCounts.set(s, 0);
  }
  const appsPerJob = new Map<string, number>();

  for (const app of allApps) {
    pipelineCounts.set(app.status, (pipelineCounts.get(app.status) ?? 0) + 1);
    appsPerJob.set(app.job_id, (appsPerJob.get(app.job_id) ?? 0) + 1);
  }

  const jobStats = allJobs
    .map((j) => ({
      id: j.id,
      title: j.title,
      status: j.status,
      count: appsPerJob.get(j.id) ?? 0,
    }))
    .slice(0, 6);

  const totalApps = allApps.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">CRM Dashboard</h1>
          <p className="text-muted-foreground text-sm">
            Live overview of open positions and candidate pipeline.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <RealtimeApplicantsListener />
          <Link href="/admin/jobs/new">
            <Button size="sm">Post New Job</Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-sm font-medium">
              Open Jobs
            </CardTitle>
            <Briefcase className="text-primary h-4 w-4" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold">{openJobsCount}</p>
            <p className="text-muted-foreground text-xs">
              {allJobs.length} total jobs in CRM
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-sm font-medium">
              New Today
            </CardTitle>
            <Inbox className="text-primary h-4 w-4" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold">{newTodayCount}</p>
            <p className="text-muted-foreground text-xs">
              Submitted today (UTC)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-sm font-medium">
              Total Applicants
            </CardTitle>
            <Users className="text-primary h-4 w-4" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold">{totalApps}</p>
            <p className="text-muted-foreground text-xs">
              {pipelineCounts.get("new") ?? 0} awaiting review
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-sm font-medium">
              In Interview / Offered
            </CardTitle>
            <CalendarCheck
              className="text-primary h-4 w-4"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold">
              {(pipelineCounts.get("interview") ?? 0) +
                (pipelineCounts.get("offered") ?? 0)}
            </p>
            <p className="text-muted-foreground text-xs">
              {pipelineCounts.get("hired") ?? 0} hired total
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pipeline Chart & Applications per Job */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pipeline Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {APPLICATION_STATUSES.map((stage) => {
              const count = pipelineCounts.get(stage) ?? 0;
              const pct =
                totalApps > 0 ? Math.round((count / totalApps) * 100) : 0;
              return (
                <div key={stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="capitalize">{stage}</span>
                    <span className="text-muted-foreground">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="bg-muted h-2.5 w-full overflow-hidden rounded-full">
                    <div
                      className="bg-primary h-full rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Applications per Job</CardTitle>
            <Link
              href="/admin/applicants"
              className="text-primary text-xs font-semibold hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {jobStats.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No jobs created yet.
              </p>
            ) : (
              <div className="space-y-3">
                {jobStats.map((job) => (
                  <div
                    key={job.id}
                    className="border-border/60 flex items-center justify-between gap-3 border-b pb-2.5 last:border-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/applicants?jobId=${job.id}`}
                        className="hover:text-primary block truncate text-sm font-medium hover:underline"
                      >
                        {job.title}
                      </Link>
                      <Badge
                        variant="outline"
                        className="mt-1 text-[10px] uppercase"
                      >
                        {job.status}
                      </Badge>
                    </div>
                    <Badge variant="secondary">{job.count}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
