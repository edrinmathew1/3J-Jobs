import type { Metadata } from "next";
import Link from "next/link";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Download,
  TrendingUp,
  Users,
} from "lucide-react";
import { DashboardChartsAndBoard } from "@/components/admin/DashboardChartsAndBoard";
import { Button } from "@/components/ui/button";
import {
  computeDashboardAnalytics,
  parseAnalyticsRange,
  type AnalyticsApplicationRow,
  type AnalyticsJobRow,
} from "@/lib/admin/analytics";
import { requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard",
};

export const dynamic = "force-dynamic";

const RANGE_OPTIONS = [
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "90d", label: "Last 90 days" },
  { key: "all", label: "All time" },
] as const;

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireActiveStaff();
  const params = await searchParams;
  const rangeParam =
    typeof params.range === "string" ? params.range : undefined;
  const range = parseAnalyticsRange(rangeParam);

  const supabase = await createSupabaseServerClient();

  const [{ data: jobsData }, { data: appsData }] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, title, slug, status, openings, closing_date, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("applications")
      .select(
        "id, job_id, full_name, email, experience_years, qualification, status, created_at, job:jobs(id, title), domain:domains(id, name)"
      )
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(500),
  ]);

  const jobs = (jobsData ?? []) as unknown as AnalyticsJobRow[];
  const applications = (appsData ?? []) as unknown as AnalyticsApplicationRow[];

  const analytics = computeDashboardAnalytics({
    jobs,
    applications,
    range,
  });

  return (
    <div className="space-y-7">
      {/* Header Row: Title + Range Selector + Export Button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-foreground text-2xl font-bold tracking-tight">
            Dashboard
          </h1>
          <p className="text-muted-foreground text-xs">
            Recruiting overview, apply rate, active listings, and hiring
            pipeline
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <nav
            aria-label="Analytics date range"
            className="border-border bg-background inline-flex items-center gap-1 rounded-md border p-0.5 text-xs"
          >
            <Calendar
              className="text-muted-foreground mx-1.5 h-3.5 w-3.5"
              aria-hidden="true"
            />
            {RANGE_OPTIONS.map((opt) => (
              <Link
                key={opt.key}
                href={opt.key === "30d" ? "/admin" : `/admin?range=${opt.key}`}
                className={cn(
                  "rounded px-2.5 py-1.5 font-medium transition-colors",
                  range === opt.key
                    ? "bg-secondary text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {opt.label}
              </Link>
            ))}
          </nav>

          <a href="/api/admin/applicants/export">
            <Button size="sm">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export
            </Button>
          </a>
        </div>
      </div>

      {/* 4-Column Decontainerized KPI Strip (Hairline Dividers) */}
      <section
        aria-label="Recruiting KPIs"
        className="border-border lg:divide-border grid grid-cols-1 gap-6 border-y py-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x"
      >
        <div className="lg:pr-6">
          <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
            <Users className="text-primary h-3.5 w-3.5" aria-hidden="true" />
            <span>Total Applicants</span>
          </div>
          <p className="text-foreground mt-2 text-3xl font-semibold tracking-tight">
            {analytics.totalApplicants}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {analytics.applicantsDeltaPct !== null ? (
              <span
                className={cn(
                  "font-medium",
                  analytics.applicantsDeltaPct >= 0
                    ? "text-emerald-600"
                    : "text-rose-600"
                )}
              >
                {analytics.applicantsDeltaPct >= 0 ? "▲" : "▼"}{" "}
                {Math.abs(analytics.applicantsDeltaPct)}% vs prev (
                {analytics.prevApplicants})
              </span>
            ) : (
              <span>All submitted applications</span>
            )}
          </p>
        </div>

        <div className="lg:px-6">
          <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
            <Briefcase
              className="text-primary h-3.5 w-3.5"
              aria-hidden="true"
            />
            <span>Active Job Listings</span>
          </div>
          <p className="text-foreground mt-2 text-3xl font-semibold tracking-tight">
            {analytics.activeJobsCount}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {analytics.totalOpenings} open positions ·{" "}
            {analytics.totalJobsCount} total jobs
          </p>
        </div>

        <div className="lg:px-6">
          <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
            <TrendingUp
              className="text-primary h-3.5 w-3.5"
              aria-hidden="true"
            />
            <span>Apply Rate</span>
          </div>
          <p className="text-foreground mt-2 text-3xl font-semibold tracking-tight">
            {analytics.applyRatePerJob}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            Avg applicants per open role
          </p>
        </div>

        <div className="lg:pl-6">
          <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
            <CheckCircle2
              className="text-primary h-3.5 w-3.5"
              aria-hidden="true"
            />
            <span>Review Rate</span>
          </div>
          <p className="text-foreground mt-2 text-3xl font-semibold tracking-tight">
            {analytics.reviewedRatePct}%
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {analytics.newAwaitingCount} awaiting initial review
          </p>
        </div>
      </section>

      {/* SVG Trend Chart, Recent Activity Table & Interactive Pipeline Board */}
      <DashboardChartsAndBoard
        analytics={analytics}
        initialApplications={applications}
      />
    </div>
  );
}
