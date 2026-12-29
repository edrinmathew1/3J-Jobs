"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import { JobsTableActions } from "@/components/admin/JobsTableActions";
import {
  MultiSortBar,
  type SortFieldOption,
} from "@/components/admin/MultiSortBar";
import { Badge } from "@/components/ui/badge";
import {
  applyMultiSort,
  toggleSortKey,
  type SortCriterion,
} from "@/lib/admin/sorting";
import type { JobStatus } from "@/lib/supabase/database.types";

export interface CrmJobRow {
  id: string;
  title: string;
  slug: string;
  location: string;
  status: JobStatus;
  closing_date: string | null;
  openings: number;
  experience_min: number;
  created_at: string;
  applicantCount: number;
  domain: { id: string; name: string } | null;
}

type JobSortKey =
  | "domain"
  | "title"
  | "status"
  | "applicants"
  | "openings"
  | "closing_date"
  | "created_at";

const JOB_SORT_OPTIONS: readonly SortFieldOption<JobSortKey>[] = [
  { key: "domain", label: "Domain", defaultDir: "asc" },
  { key: "title", label: "Role Title", defaultDir: "asc" },
  { key: "status", label: "Status", defaultDir: "asc" },
  { key: "applicants", label: "Applicants", defaultDir: "desc" },
  { key: "openings", label: "Openings", defaultDir: "desc" },
  { key: "closing_date", label: "Closing Date", defaultDir: "asc" },
  { key: "created_at", label: "Created Date", defaultDir: "desc" },
];

const JOB_STATUS_RANK: Record<JobStatus, number> = {
  published: 1,
  draft: 2,
  closed: 3,
  archived: 4,
};

interface JobsWorkspaceProps {
  initialJobs: CrmJobRow[];
  domains: Array<{ id: string; name: string }>;
  canDelete: boolean;
  initialQuery?: string;
  initialStatus?: string;
  initialDomainId?: string;
}

export function JobsWorkspace({
  initialJobs,
  domains,
  canDelete,
  initialQuery = "",
  initialStatus = "",
  initialDomainId = "",
}: JobsWorkspaceProps) {
  const [q, setQ] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [domainFilter, setDomainFilter] = useState(initialDomainId);
  const [sortCriteria, setSortCriteria] = useState<SortCriterion<JobSortKey>[]>(
    [{ key: "created_at", dir: "desc" }]
  );

  const filteredAndSorted = useMemo(() => {
    const cleanQ = q.trim().toLowerCase();
    const filtered = initialJobs.filter((job) => {
      if (statusFilter && job.status !== statusFilter) return false;
      if (domainFilter && job.domain?.id !== domainFilter) return false;
      if (cleanQ) {
        const matchesTitle = job.title.toLowerCase().includes(cleanQ);
        const matchesLocation = job.location.toLowerCase().includes(cleanQ);
        const matchesDomain =
          job.domain?.name.toLowerCase().includes(cleanQ) ?? false;
        if (!matchesTitle && !matchesLocation && !matchesDomain) return false;
      }
      return true;
    });

    return applyMultiSort(filtered, sortCriteria, {
      domain: (j) => j.domain?.name ?? "",
      title: (j) => j.title,
      status: (j) => JOB_STATUS_RANK[j.status] ?? 99,
      applicants: (j) => j.applicantCount,
      openings: (j) => j.openings,
      closing_date: (j) => j.closing_date ?? null,
      created_at: (j) => j.created_at,
    });
  }, [initialJobs, q, statusFilter, domainFilter, sortCriteria]);

  function handleHeaderSort(
    key: JobSortKey,
    defaultDir: "asc" | "desc",
    e: React.MouseEvent
  ) {
    setSortCriteria((curr) => toggleSortKey(curr, key, defaultDir, e.shiftKey));
  }

  function renderSortIndicator(key: JobSortKey) {
    const idx = sortCriteria.findIndex((c) => c.key === key);
    if (idx === -1) return null;
    const item = sortCriteria[idx]!;
    return (
      <span className="text-primary ml-1 inline-flex items-center gap-0.5 text-[10px]">
        {item.dir === "asc" ? (
          <ArrowUp className="h-3 w-3" aria-hidden="true" />
        ) : (
          <ArrowDown className="h-3 w-3" aria-hidden="true" />
        )}
        {sortCriteria.length > 1 && <span>{idx + 1}</span>}
      </span>
    );
  }

  return (
    <div className="space-y-4">
      <div className="border-border space-y-3 border-y py-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search job title, location, or domain..."
            aria-label="Search job postings"
            className="border-input bg-background h-9 min-w-[200px] flex-1 rounded-md border px-3 text-sm"
          />
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            aria-label="Filter by domain"
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value="">All domains</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="closed">Closed</option>
            <option value="archived">Archived</option>
          </select>
          {(q || statusFilter || domainFilter) && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setStatusFilter("");
                setDomainFilter("");
              }}
              className="text-muted-foreground hover:text-foreground text-xs underline"
            >
              Reset filters
            </button>
          )}
        </div>

        <MultiSortBar
          options={JOB_SORT_OPTIONS}
          criteria={sortCriteria}
          onChange={setSortCriteria}
          label="Sort jobs"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-border text-muted-foreground border-b text-xs">
            <tr>
              <th className="py-3 pr-4 font-bold">
                <button
                  type="button"
                  onClick={(e) => handleHeaderSort("title", "asc", e)}
                  className="hover:text-foreground inline-flex items-center"
                  title="Sort by role (Shift+click to stack)"
                >
                  Role{renderSortIndicator("title")}
                </button>
              </th>
              <th className="px-4 py-3 font-bold">
                <button
                  type="button"
                  onClick={(e) => handleHeaderSort("domain", "asc", e)}
                  className="hover:text-foreground inline-flex items-center"
                  title="Sort by domain (Shift+click to stack)"
                >
                  Domain{renderSortIndicator("domain")}
                </button>
              </th>
              <th className="px-4 py-3 font-bold">
                <button
                  type="button"
                  onClick={(e) => handleHeaderSort("status", "asc", e)}
                  className="hover:text-foreground inline-flex items-center"
                  title="Sort by status (Shift+click to stack)"
                >
                  Status{renderSortIndicator("status")}
                </button>
              </th>
              <th className="px-4 py-3 font-bold">
                <button
                  type="button"
                  onClick={(e) => handleHeaderSort("applicants", "desc", e)}
                  className="hover:text-foreground inline-flex items-center"
                  title="Sort by applicants (Shift+click to stack)"
                >
                  Applicants{renderSortIndicator("applicants")}
                </button>
              </th>
              <th className="px-4 py-3 font-bold">
                <button
                  type="button"
                  onClick={(e) => handleHeaderSort("closing_date", "asc", e)}
                  className="hover:text-foreground inline-flex items-center"
                  title="Sort by closing date (Shift+click to stack)"
                >
                  Closing{renderSortIndicator("closing_date")}
                </button>
              </th>
              <th className="py-3 pl-4 font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-border/70 divide-y">
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="text-muted-foreground py-10 text-center"
                >
                  No job postings match your filters.
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((job) => (
                <tr key={job.id} className="hover:bg-secondary/40">
                  <td className="py-3.5 pr-4">
                    <Link
                      href={`/admin/jobs/${job.id}`}
                      className="hover:text-primary font-medium hover:underline"
                    >
                      {job.title}
                    </Link>
                    <p className="text-muted-foreground text-xs">
                      {job.location} · {job.openings} open
                    </p>
                  </td>
                  <td className="text-muted-foreground px-4 py-3.5">
                    {job.domain?.name ?? "—"}
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge
                      variant={
                        job.status === "published"
                          ? "secondary"
                          : job.status === "closed"
                            ? "destructive"
                            : "outline"
                      }
                      className="capitalize"
                    >
                      {job.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5">
                    <Link
                      href={`/admin/applicants?jobId=${job.id}`}
                      className="text-primary font-medium hover:underline"
                    >
                      {job.applicantCount}
                    </Link>
                  </td>
                  <td className="text-muted-foreground px-4 py-3.5 text-xs">
                    {job.closing_date ?? "Open"}
                  </td>
                  <td className="py-3.5 pl-4">
                    <JobsTableActions
                      jobId={job.id}
                      status={job.status}
                      canDelete={canDelete}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
