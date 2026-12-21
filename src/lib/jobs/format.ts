import type {
  JobType,
  SalaryPeriod,
  WorkMode,
} from "@/lib/supabase/database.types";

const WORK_MODE_LABELS: Record<WorkMode, string> = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
};

const JOB_TYPE_LABELS: Record<JobType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  internship: "Internship",
};

const SALARY_PERIOD_LABELS: Record<SalaryPeriod, string> = {
  year: "year",
  month: "month",
  hour: "hour",
};

export function formatWorkMode(mode: WorkMode): string {
  return WORK_MODE_LABELS[mode];
}

export function formatJobType(type: JobType): string {
  return JOB_TYPE_LABELS[type];
}

export function formatExperienceRange(min: number, max: number | null): string {
  if (max === null || max === min) {
    return min === 0 ? "Fresher (0 yrs)" : `${min}+ yrs`;
  }
  return `${min}–${max} yrs`;
}

export function formatSalaryRange(params: {
  showSalary: boolean;
  min: number | null;
  max: number | null;
  currency: string;
  period: SalaryPeriod;
}): string | null {
  if (!params.showSalary || (params.min === null && params.max === null)) {
    return null;
  }

  const formatter = new Intl.NumberFormat(
    params.currency === "INR" ? "en-IN" : "en-US",
    {
      style: "currency",
      currency: params.currency,
      maximumFractionDigits: 0,
    }
  );

  const periodLabel = SALARY_PERIOD_LABELS[params.period];
  if (params.min !== null && params.max !== null) {
    if (params.min === params.max) {
      return `${formatter.format(params.min)} / ${periodLabel}`;
    }
    return `${formatter.format(params.min)} – ${formatter.format(params.max)} / ${periodLabel}`;
  }
  if (params.min !== null) {
    return `From ${formatter.format(params.min)} / ${periodLabel}`;
  }
  return `Up to ${formatter.format(params.max as number)} / ${periodLabel}`;
}

export function formatClosingDate(closingDate: string | null): string {
  if (!closingDate) {
    return "Open until filled";
  }
  const date = new Date(`${closingDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return closingDate;
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** True when a job is published and its closing_date (UTC date) has not passed. */
export function isJobAcceptingApplications(
  status: string,
  closingDate: string | null,
  now: Date = new Date()
): boolean {
  if (status !== "published") {
    return false;
  }
  if (!closingDate) {
    return true;
  }
  const todayIso = now.toISOString().slice(0, 10);
  return closingDate >= todayIso;
}
