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

type Counts = Partial<Record<ApplicationStatus, number>>;
export interface PipelinePreview {
  rows: AnalyticsApplicationRow[];
  counts: Counts;
}
export interface DashboardSummary {
  today: string;
  jobs: (AnalyticsJobRow & { applicantCount: number })[];
  stages: Counts;
  previous: Counts;
  trend: Record<string, number>;
}
export function startDate(today: string, days: number) {
  return new Date(Date.parse(today) - (days - 1) * 86400000)
    .toISOString()
    .slice(0, 10);
}

function buildTrend({ today, trend }: DashboardSummary, range: AnalyticsRange) {
  const points: TrendPoint[] = [];
  if (range === "all") {
    const first = Object.keys(trend).sort()[0] ?? today;
    const start = new Date(first);
    const end = new Date(today);
    const months =
      (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
      end.getUTCMonth() -
      start.getUTCMonth() +
      1;
    const group = Math.ceil(months / 7);
    for (let i = 0; i < months; i++) {
      const date = new Date(
        Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1)
      );
      const count = trend[date.toISOString().slice(0, 10)] ?? 0;
      const label = date.toLocaleDateString("en-US", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      });
      if (i % group === 0) points.push({ label, count });
      else {
        const point = points[points.length - 1]!;
        point.count += count;
        point.label = label;
      }
    }
  } else {
    const days = parseInt(range, 10);
    const group = days === 7 ? 1 : days / 6;
    for (let i = days; i > 0; i--) {
      const day = startDate(today, i);
      const label = new Date(day).toLocaleDateString(
        "en-US",
        days === 7
          ? { weekday: "short", timeZone: "UTC" }
          : { month: "short", day: "numeric", timeZone: "UTC" }
      );
      if ((days - i) % group === 0) points.push({ label, count: 0 });
      const point = points[points.length - 1]!;
      point.label = label;
      point.count += trend[day] ?? 0;
    }
  }
  return points;
}

export function computeDashboardAnalytics(
  summary: DashboardSummary,
  range: AnalyticsRange
): DashboardAnalytics {
  const { jobs, stages, previous, today: todayIso } = summary;
  const sum = (counts: Counts, advanced = false) =>
    APPLICATION_STATUSES.reduce(
      (n, key) =>
        n + (!advanced || isAdvancedStage(key) ? (counts[key] ?? 0) : 0),
      0
    );
  const totalApplicants = sum(stages),
    prevApplicants = sum(previous);
  const advancedCount = sum(stages, true),
    prevAdvancedCount = sum(previous, true);
  const newAwaitingCount = stages.new ?? 0;
  const stageCounts = {} as Record<ApplicationStatus, number>;
  for (const key of APPLICATION_STATUSES) stageCounts[key] = stages[key] ?? 0;
  const appsPerJob = jobs;
  const trend = buildTrend(summary, range);
  const activeJobs = jobs.filter(
    (j) =>
      j.status === "published" &&
      (!j.closing_date || j.closing_date >= todayIso)
  );
  const totalOpenings = activeJobs.reduce(
    (sum, j) => sum + (j.openings || 1),
    0
  );

  const applicantsDeltaPct =
    range === "all" ? null : calcDeltaPct(totalApplicants, prevApplicants);

  const shortlistRatePct =
    totalApplicants > 0
      ? Math.round((advancedCount / totalApplicants) * 100)
      : 0;

  const prevShortlistRatePct =
    range === "all" || prevApplicants === 0
      ? null
      : Math.round((prevAdvancedCount / prevApplicants) * 100);
  const shortlistDeltaPct =
    prevShortlistRatePct === null
      ? null
      : shortlistRatePct - prevShortlistRatePct;

  const reviewedCount = totalApplicants - newAwaitingCount;
  const reviewedRatePct =
    totalApplicants > 0
      ? Math.round((reviewedCount / totalApplicants) * 100)
      : 0;

  const applyRatePerJob =
    activeJobs.length > 0
      ? Number((totalApplicants / activeJobs.length).toFixed(1))
      : totalApplicants;

  let peakPoint: TrendPoint | null = null;
  for (const pt of trend) {
    if (!peakPoint || pt.count >= peakPoint.count) {
      peakPoint = pt;
    }
  }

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
