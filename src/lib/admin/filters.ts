import type { JobStatus } from "@/lib/supabase/database.types";

export function parseMultiParam(
  raw: string | string[] | undefined | null
): string[] {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : [raw];
  const split = items
    .flatMap((item) => item.split(","))
    .map((item) => item.trim())
    .filter(Boolean);
  return Array.from(new Set(split));
}

export interface JobFilterable {
  title: string;
  location: string;
  status: JobStatus;
  domain: { id: string; name: string } | null;
}

export function filterAdminJobs<T extends JobFilterable>(
  jobs: readonly T[],
  criteria: {
    q: string;
    domainIds: readonly string[];
    statuses: readonly JobStatus[];
  }
): T[] {
  const cleanQ = criteria.q.trim().toLowerCase();
  return jobs.filter((job) => {
    if (
      criteria.domainIds.length > 0 &&
      (!job.domain?.id || !criteria.domainIds.includes(job.domain.id))
    ) {
      return false;
    }
    if (
      criteria.statuses.length > 0 &&
      !criteria.statuses.includes(job.status)
    ) {
      return false;
    }
    if (cleanQ) {
      const matchesTitle = job.title.toLowerCase().includes(cleanQ);
      const matchesLocation = job.location.toLowerCase().includes(cleanQ);
      const matchesDomain =
        job.domain?.name.toLowerCase().includes(cleanQ) ?? false;
      if (!matchesTitle && !matchesLocation && !matchesDomain) return false;
    }
    return true;
  });
}

export interface ApplicantFilterable {
  full_name: string;
  email: string;
  phone: string;
  experience_years: number;
  status: string;
  created_at: string;
  job: { id: string; title: string } | null;
  domain: { id: string; name: string } | null;
}

export interface ApplicantFilterCriteria {
  q: string;
  jobIds: readonly string[];
  domainIds: readonly string[];
  statuses: readonly string[];
  expMin: string;
  from: string;
  to: string;
}

export function filterAdminApplicants<T extends ApplicantFilterable>(
  rows: readonly T[],
  criteria: ApplicantFilterCriteria
): T[] {
  const cleanQ = criteria.q.trim().toLowerCase();
  const minExp =
    criteria.expMin.trim() !== "" && !Number.isNaN(Number(criteria.expMin))
      ? Number(criteria.expMin)
      : null;

  return rows.filter((row) => {
    if (
      criteria.jobIds.length > 0 &&
      (!row.job?.id || !criteria.jobIds.includes(row.job.id))
    ) {
      return false;
    }
    if (
      criteria.domainIds.length > 0 &&
      (!row.domain?.id || !criteria.domainIds.includes(row.domain.id))
    ) {
      return false;
    }
    if (
      criteria.statuses.length > 0 &&
      !criteria.statuses.includes(row.status)
    ) {
      return false;
    }
    if (minExp !== null && row.experience_years < minExp) {
      return false;
    }
    if (criteria.from) {
      const createdDay = row.created_at.slice(0, 10);
      if (createdDay < criteria.from) return false;
    }
    if (criteria.to) {
      const createdDay = row.created_at.slice(0, 10);
      if (createdDay > criteria.to) return false;
    }
    if (cleanQ) {
      const hay =
        `${row.full_name} ${row.email} ${row.phone} ${row.job?.title ?? ""} ${row.domain?.name ?? ""}`.toLowerCase();
      if (!hay.includes(cleanQ)) return false;
    }
    return true;
  });
}

export function buildApplicantsExportHref(
  criteria: ApplicantFilterCriteria & { view?: "active" | "trash" }
): string {
  const params = new URLSearchParams();
  if (criteria.view === "trash") params.set("view", "trash");
  if (criteria.q.trim()) params.set("q", criteria.q.trim());
  if (criteria.jobIds.length > 0)
    params.set("jobId", criteria.jobIds.join(","));
  if (criteria.domainIds.length > 0)
    params.set("domainId", criteria.domainIds.join(","));
  if (criteria.statuses.length > 0)
    params.set("status", criteria.statuses.join(","));
  if (criteria.expMin.trim()) params.set("expMin", criteria.expMin.trim());
  if (criteria.from) params.set("from", criteria.from);
  if (criteria.to) params.set("to", criteria.to);

  const qs = params.toString();
  return qs
    ? `/api/admin/applicants/export?${qs}`
    : "/api/admin/applicants/export";
}
