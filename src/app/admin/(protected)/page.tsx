import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CopyPortalUrlButton } from "@/components/admin/CopyPortalUrlButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getPublicEnv } from "@/lib/env";
import { requireActiveStaff } from "@/lib/auth/staff";
import type { ApplicationStatus } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { APPLICATION_STATUSES } from "@/lib/validation/crm";

export const metadata: Metadata = {
  title: "Dashboard",
};

export const dynamic = "force-dynamic";

function getGreeting(email: string): string {
  const hour = new Date().getHours();
  const timePart =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const rawName = email.split("@")[0]?.split(/[._-]/)[0] ?? "";
  const formattedName = rawName
    ? rawName.charAt(0).toUpperCase() + rawName.slice(1)
    : "Team";
  return `${timePart}, ${formattedName}`;
}

export default async function AdminDashboardPage() {
  const staff = await requireActiveStaff();
  const env = getPublicEnv();
  const portalUrl = `https://${env.NEXT_PUBLIC_SITE_HOST}`;
  const supabase = await createSupabaseServerClient();

  const todayIso = new Date().toISOString().slice(0, 10);

  const [{ data: jobs }, { data: applications }] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, title, status, closing_date")
      .order("created_at", { ascending: false }),
    supabase
      .from("applications")
      .select(
        "id, job_id, full_name, email, experience_years, status, created_at, job:jobs(title)"
      )
      .order("created_at", { ascending: false }),
  ]);

  const allJobs = jobs ?? [];
  const allApps = (applications ?? []) as unknown as Array<{
    id: string;
    job_id: string;
    full_name: string;
    email: string;
    experience_years: number;
    status: ApplicationStatus;
    created_at: string;
    job: { title: string } | null;
  }>;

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

  const awaitingReviewCount = pipelineCounts.get("new") ?? 0;
  const inProgressCount =
    (pipelineCounts.get("shortlisted") ?? 0) +
    (pipelineCounts.get("interview") ?? 0) +
    (pipelineCounts.get("offered") ?? 0);
  const hiredCount = pipelineCounts.get("hired") ?? 0;
  const totalApps = allApps.length;

  const recentApplicants = allApps.slice(0, 6);
  const topJobs = allJobs
    .map((j) => ({
      id: j.id,
      title: j.title,
      status: j.status,
      count: appsPerJob.get(j.id) ?? 0,
    }))
    .slice(0, 5);

  return (
    <div className="space-y-9">
      {/* Greeting & single primary action */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-foreground text-2xl font-normal tracking-tight sm:text-3xl">
            {getGreeting(staff.email)}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {awaitingReviewCount === 0
              ? "All submitted applications have been reviewed."
              : `${awaitingReviewCount} new ${
                  awaitingReviewCount === 1
                    ? "applicant hasn't"
                    : "applicants haven't"
                } been reviewed yet.`}{" "}
            <Link
              href="/admin/applicants?status=new"
              className="text-primary font-medium hover:underline"
            >
              Review applicants →
            </Link>
          </p>
        </div>

        <Link href="/admin/jobs/new">
          <Button>Post new job</Button>
        </Link>
      </div>

      {/* Decontainerized KPI Strip (no boxed cards, clean hairline dividers) */}
      <section
        aria-label="Key metrics"
        className="border-border grid grid-cols-2 gap-6 border-y py-6 sm:grid-cols-4"
      >
        <div>
          <p className="text-muted-foreground text-xs">Open jobs</p>
          <p className="text-foreground mt-1 text-3xl font-normal tracking-tight">
            {openJobsCount}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {allJobs.length} total roles
          </p>
        </div>

        <div>
          <p className="text-muted-foreground text-xs">Total applicants</p>
          <p className="text-foreground mt-1 text-3xl font-normal tracking-tight">
            {totalApps}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {newTodayCount} received today
          </p>
        </div>

        <div>
          <p className="text-muted-foreground text-xs">In pipeline</p>
          <p className="text-foreground mt-1 text-3xl font-normal tracking-tight">
            {inProgressCount}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            Shortlisted, interview &amp; offer
          </p>
        </div>

        <div>
          <p className="text-muted-foreground text-xs">Hired</p>
          <p className="text-foreground mt-1 text-3xl font-normal tracking-tight">
            {hiredCount > 0 ? hiredCount : "—"}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {hiredCount > 0 ? "Completed hires" : "None recorded yet"}
          </p>
        </div>
      </section>

      {/* Clean 2-column decontainerized workspace */}
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Left: Recent Applicants + Pipeline Breakdown */}
        <div className="space-y-9 lg:col-span-7">
          <section aria-labelledby="new-applicants-heading">
            <div className="border-border flex items-center justify-between border-b pb-3">
              <h2
                id="new-applicants-heading"
                className="text-foreground text-sm font-medium"
              >
                Recent applicants
              </h2>
              <Link
                href="/admin/applicants"
                className="text-primary text-xs font-medium hover:underline"
              >
                View all
              </Link>
            </div>

            {recentApplicants.length === 0 ? (
              <p className="text-muted-foreground py-6 text-sm">
                No applications submitted yet.
              </p>
            ) : (
              <div className="divide-border/80 divide-y">
                {recentApplicants.map((app) => (
                  <Link
                    key={app.id}
                    href={`/admin/applicants?q=${encodeURIComponent(app.email)}`}
                    className="hover:bg-secondary/60 -mx-2 flex items-center justify-between gap-4 rounded-md px-2 py-3.5 transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="text-foreground font-medium">
                        {app.full_name}
                      </span>
                      <span className="text-muted-foreground ml-2.5 text-xs">
                        {app.job?.title ?? "Role"} · {app.experience_years} yrs
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 text-xs">
                      <span className="text-muted-foreground">
                        {new Date(app.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                      <Badge
                        variant={app.status === "new" ? "secondary" : "outline"}
                        className="capitalize"
                      >
                        {app.status}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="pipeline-heading">
            <div className="border-border flex items-center justify-between border-b pb-3">
              <h2
                id="pipeline-heading"
                className="text-foreground text-sm font-medium"
              >
                Pipeline stages
              </h2>
              <span className="text-muted-foreground text-xs">
                {totalApps} total
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {APPLICATION_STATUSES.map((stage) => {
                const count = pipelineCounts.get(stage) ?? 0;
                const pct =
                  totalApps > 0 ? Math.round((count / totalApps) * 100) : 0;
                return (
                  <div
                    key={stage}
                    className="grid grid-cols-12 items-center gap-3 text-xs"
                  >
                    <span className="text-muted-foreground col-span-3 capitalize">
                      {stage}
                    </span>
                    <div className="bg-secondary col-span-7 h-1.5 overflow-hidden rounded-full">
                      <div
                        className="bg-primary h-full rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-foreground col-span-2 text-right font-medium">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Website status, quick links & applications per job */}
        <div className="space-y-9 lg:col-span-5">
          <section aria-labelledby="portal-heading" className="space-y-3">
            <div className="flex items-center gap-2">
              <h2
                id="portal-heading"
                className="text-foreground text-sm font-medium"
              >
                Careers portal
              </h2>
              <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                  aria-hidden="true"
                />
                Live
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground truncate">
                {portalUrl}
              </span>
              <CopyPortalUrlButton url={portalUrl} />
            </div>

            <div>
              <Link
                href="/"
                target="_blank"
                className="text-primary text-xs font-medium hover:underline"
              >
                Open public website →
              </Link>
            </div>
          </section>

          <section
            aria-labelledby="quick-create-heading"
            className="border-border border-t pt-6"
          >
            <h2
              id="quick-create-heading"
              className="text-muted-foreground mb-2 text-xs font-medium"
            >
              Quick actions
            </h2>
            <div className="divide-border/70 divide-y">
              <Link
                href="/admin/jobs/new"
                className="text-foreground hover:text-primary flex items-center justify-between py-2.5 text-sm transition-colors"
              >
                <span>New job posting</span>
                <ArrowRight
                  className="text-muted-foreground h-4 w-4"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/admin/applicants"
                className="text-foreground hover:text-primary flex items-center justify-between py-2.5 text-sm transition-colors"
              >
                <span>Review pipeline</span>
                <ArrowRight
                  className="text-muted-foreground h-4 w-4"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/admin/domains"
                className="text-foreground hover:text-primary flex items-center justify-between py-2.5 text-sm transition-colors"
              >
                <span>Manage domains</span>
                <ArrowRight
                  className="text-muted-foreground h-4 w-4"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </section>

          <section
            aria-labelledby="top-jobs-heading"
            className="border-border border-t pt-6"
          >
            <div className="mb-2 flex items-center justify-between">
              <h2
                id="top-jobs-heading"
                className="text-muted-foreground text-xs font-medium"
              >
                Applications per job
              </h2>
              <Link
                href="/admin/jobs"
                className="text-primary text-xs font-medium hover:underline"
              >
                All jobs
              </Link>
            </div>
            {topJobs.length === 0 ? (
              <p className="text-muted-foreground text-xs">No jobs yet.</p>
            ) : (
              <div className="divide-border/70 divide-y">
                {topJobs.map((job) => (
                  <Link
                    key={job.id}
                    href={`/admin/applicants?jobId=${job.id}`}
                    className="hover:text-primary flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <span className="truncate">{job.title}</span>
                    <span className="text-muted-foreground shrink-0 text-xs font-medium">
                      {job.count}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
