"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import {
  CheckboxFilterDropdown,
  type CheckboxFilterOption,
} from "@/components/admin/CheckboxFilterDropdown";
import { JobsTableActions } from "@/components/admin/JobsTableActions";
import {
  MultiSortBar,
  type SortFieldOption,
} from "@/components/admin/MultiSortBar";
import { Badge } from "@/components/ui/badge";
import { filterAdminJobs } from "@/lib/admin/filters";
import {
  applyMultiSort,
  toggleSortKey,
  type SortCriterion,
} from "@/lib/admin/sorting";
import type { JobStatus } from "@/lib/supabase/database.types";
import { JOB_STATUSES } from "@/lib/validation/crm";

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
  initialStatuses?: JobStatus[];
  initialDomainIds?: string[];
}

export function JobsWorkspace({
  initialJobs,
  domains,
  canDelete,
  initialQuery = "",
  initialStatuses = [],
  initialDomainIds = [],
}: JobsWorkspaceProps) {
  const [q, setQ] = useState(initialQuery);
  const [selectedStatuses, setSelectedStatuses] =
    useState<JobStatus[]>(initialStatuses);
  const [selectedDomainIds, setSelectedDomainIds] =
    useState<string[]>(initialDomainIds);
  const [sortCriteria, setSortCriteria] = useState<SortCriterion<JobSortKey>[]>(
    [{ key: "created_at", dir: "desc" }]
  );

  const domainOptions = useMemo<CheckboxFilterOption[]>(() => {
    const counts = new Map<string, number>();
    for (const job of initialJobs) {
      if (job.domain?.id) {
        counts.set(job.domain.id, (counts.get(job.domain.id) ?? 0) + 1);
      }
    }
    return domains.map((d) => ({
      value: d.id,
      label: d.name,
      count: counts.get(d.id) ?? 0,
    }));
  }, [domains, initialJobs]);

  const statusOptions = useMemo<CheckboxFilterOption[]>(() => {
    const counts = new Map<string, number>();
    for (const job of initialJobs) {
      counts.set(job.status, (counts.get(job.status) ?? 0) + 1);
    }
    return JOB_STATUSES.map((s) => ({
      value: s,
      label: s,
      count: counts.get(s) ?? 0,
    }));
  }, [initialJobs]);

  const filteredAndSorted = useMemo(() => {
    const filtered = filterAdminJobs(initialJobs, {
      q,
      domainIds: selectedDomainIds,
      statuses: selectedStatuses,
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
  }, [initialJobs, q, selectedStatuses, selectedDomainIds, sortCriteria]);

  const hasActiveFilters =
    Boolean(q) || selectedStatuses.length > 0 || selectedDomainIds.length > 0;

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
          <CheckboxFilterDropdown
            label="Domains"
            placeholder="All domains"
            options={domainOptions}
            selected={selectedDomainIds}
            onChange={setSelectedDomainIds}
          />
          <CheckboxFilterDropdown
            label="Statuses"
            placeholder="All statuses"
            options={statusOptions}
            selected={selectedStatuses}
            onChange={(vals) => setSelectedStatuses(vals as JobStatus[])}
          />
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setSelectedStatuses([]);
                setSelectedDomainIds([]);
              }}
              className="text-muted-foreground hover:text-foreground text-xs underline"
            >
              Reset filters
            </button>
          )}
        </div>

        {(selectedDomainIds.length > 0 || selectedStatuses.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">Active filters:</span>
            {selectedDomainIds.map((id) => {
              const name = domains.find((d) => d.id === id)?.name ?? id;
              return (
                <button
                  key={`domain-${id}`}
                  type="button"
                  onClick={() =>
                    setSelectedDomainIds((curr) =>
                      curr.filter((item) => item !== id)
                    )
                  }
                  className="border-primary/30 bg-secondary text-brand-navy inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium"
                >
                  <span>Domain: {name}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              );
            })}
            {selectedStatuses.map((status) => (
              <button
                key={`status-${status}`}
                type="button"
                onClick={() =>
                  setSelectedStatuses((curr) =>
                    curr.filter((item) => item !== status)
                  )
                }
                className="border-primary/30 bg-secondary text-brand-navy inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium capitalize"
              >
                <span>Status: {status}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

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
