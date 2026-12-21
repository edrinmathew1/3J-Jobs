import type {
  ApplicationStatus,
  JobStatus,
} from "@/lib/supabase/database.types";
import { APPLICATION_STATUSES } from "@/lib/validation/crm";

export type AnalyticsRange = "7d" | "30d" | "90d" | "all";

export interface AnalyticsJobRow {
  id: string;
  title: string;
  slug: string;
  status: JobStatus;
  openings: number;
  closing_date: string | null;
  created_at: string;
}

export interface AnalyticsApplicationRow {
  id: string;
  job_id: string;
  full_name: string;
  email: string;
  experience_years: number;
  qualification: string;
  status: ApplicationStatus;
  created_at: string;
  job: { id: string; title: string } | null;
  domain: { id: string; name: string } | null;
}

export interface TrendPoint {
  label: string;
  count: number;
}

export interface DashboardAnalytics {
  range: AnalyticsRange;
  totalApplicants: number;
  prevApplicants: number;
  applicantsDeltaPct: number | null;
  activeJobsCount: number;
  totalJobsCount: number;
  totalOpenings: number;
  applyRatePerJob: number;
  shortlistRatePct: number;
  prevShortlistRatePct: number | null;
  shortlistDeltaPct: number | null;
  reviewedRatePct: number;
  newAwaitingCount: number;
  trend: TrendPoint[];
  peakPoint: TrendPoint | null;
  stageCounts: Record<ApplicationStatus, number>;
  appsPerJob: Array<{
    id: string;
    title: string;
    status: JobStatus;
    openings: number;
    closing_date: string | null;
    applicantCount: number;
  }>;
}

export function parseAnalyticsRange(raw?: string | null): AnalyticsRange {
  if (raw === "7d" || raw === "30d" || raw === "90d" || raw === "all") {
    return raw;
  }
  return "30d";
}

function isAdvancedStage(status: ApplicationStatus): boolean {
  return (
    status === "shortlisted" ||
    status === "interview" ||
    status === "offered" ||
    status === "hired"
  );
}

function calcDeltaPct(current: number, previous: number): number | null {
  if (previous === 0) {
    return current > 0 ? 100 : null;
  }
  return Math.round(((current - previous) / previous) * 100);
}

export function computeDashboardAnalytics(params: {
  jobs: AnalyticsJobRow[];
  applications: AnalyticsApplicationRow[];
  range: AnalyticsRange;
  now?: Date;
}): DashboardAnalytics {
  const { jobs, applications, range } = params;
  const now = params.now ?? new Date();
  const todayIso = now.toISOString().slice(0, 10);

  const daysMap: Record<Exclude<AnalyticsRange, "all">, number> = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
  };

  let currentApps = applications;
  let prevApps: AnalyticsApplicationRow[] = [];

  if (range !== "all") {
    const days = daysMap[range];
    const windowStart = new Date(now.getTime() - days * 86400_000);
    const prevStart = new Date(windowStart.getTime() - days * 86400_000);

    currentApps = applications.filter(
      (a) => new Date(a.created_at).getTime() >= windowStart.getTime()
    );
    prevApps = applications.filter((a) => {
      const ts = new Date(a.created_at).getTime();
      return ts >= prevStart.getTime() && ts < windowStart.getTime();
    });
  }

  const activeJobs = jobs.filter(
    (j) =>
      j.status === "published" &&
      (!j.closing_date || j.closing_date >= todayIso)
  );
  const totalOpenings = activeJobs.reduce(
    (sum, j) => sum + (j.openings || 1),
    0
  );

  const totalApplicants = currentApps.length;
  const prevApplicants = prevApps.length;
  const applicantsDeltaPct =
    range === "all" ? null : calcDeltaPct(totalApplicants, prevApplicants);

  const advancedCount = currentApps.filter((a) =>
    isAdvancedStage(a.status)
  ).length;
  const shortlistRatePct =
    totalApplicants > 0
      ? Math.round((advancedCount / totalApplicants) * 100)
      : 0;

  const prevAdvancedCount = prevApps.filter((a) =>
    isAdvancedStage(a.status)
  ).length;
  const prevShortlistRatePct =
    range === "all" || prevApplicants === 0
      ? null
      : Math.round((prevAdvancedCount / prevApplicants) * 100);
  const shortlistDeltaPct =
    prevShortlistRatePct === null
      ? null
      : shortlistRatePct - prevShortlistRatePct;

  const newAwaitingCount = currentApps.filter((a) => a.status === "new").length;
  const reviewedCount = totalApplicants - newAwaitingCount;
  const reviewedRatePct =
    totalApplicants > 0
      ? Math.round((reviewedCount / totalApplicants) * 100)
      : 0;

  const applyRatePerJob =
    activeJobs.length > 0
      ? Number((totalApplicants / activeJobs.length).toFixed(1))
      : totalApplicants;

  // Build time-series buckets for the SVG area chart
  const trend: TrendPoint[] = [];
  if (range === "7d") {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400_000);
      const dayKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-US", { weekday: "short" });
      const count = currentApps.filter((a) =>
        a.created_at.startsWith(dayKey)
      ).length;
      trend.push({ label, count });
    }
  } else if (range === "30d") {
    // 6 intervals of 5 days each
    for (let b = 5; b >= 0; b--) {
      const end = new Date(now.getTime() - b * 5 * 86400_000);
      const start = new Date(end.getTime() - 5 * 86400_000);
      const label = end.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      const count = currentApps.filter((a) => {
        const ts = new Date(a.created_at).getTime();
        return ts >= start.getTime() && ts <= end.getTime();
      }).length;
      trend.push({ label, count });
    }
  } else {
    // 6 monthly buckets
    for (let m = 5; m >= 0; m--) {
      const monthDate = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1)
      );
      const ym = monthDate.toISOString().slice(0, 7);
      const label = monthDate.toLocaleDateString("en-US", {
        month: "short",
        timeZone: "UTC",
      });
      const count = applications.filter((a) =>
        a.created_at.startsWith(ym)
      ).length;
      trend.push({ label, count });
    }
  }

  let peakPoint: TrendPoint | null = null;
  for (const pt of trend) {
    if (!peakPoint || pt.count >= peakPoint.count) {
      peakPoint = pt;
    }
  }

  const stageCounts = {} as Record<ApplicationStatus, number>;
  for (const s of APPLICATION_STATUSES) {
    stageCounts[s] = 0;
  }
  const jobCountMap = new Map<string, number>();

  for (const app of applications) {
    stageCounts[app.status] = (stageCounts[app.status] ?? 0) + 1;
    jobCountMap.set(app.job_id, (jobCountMap.get(app.job_id) ?? 0) + 1);
  }

  const appsPerJob = jobs.map((j) => ({
    id: j.id,
    title: j.title,
    status: j.status,
    openings: j.openings,
    closing_date: j.closing_date,
    applicantCount: jobCountMap.get(j.id) ?? 0,
  }));

  return {
    range,
    totalApplicants,
    prevApplicants,
    applicantsDeltaPct,
    activeJobsCount: activeJobs.length,
    totalJobsCount: jobs.length,
    totalOpenings,
    applyRatePerJob,
    shortlistRatePct,
    prevShortlistRatePct,
    shortlistDeltaPct,
    reviewedRatePct,
    newAwaitingCount,
    trend,
    peakPoint,
    stageCounts,
    appsPerJob,
  };
}
