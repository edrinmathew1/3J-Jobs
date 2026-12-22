import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { JobCard } from "@/components/jobs/JobCard";
import { JobCardSkeleton } from "@/components/jobs/JobCardSkeleton";
import { JobsFilters } from "@/components/jobs/JobsFilters";
import { Button } from "@/components/ui/button";
import {
  getActiveDomainsWithCounts,
  listPublicJobs,
  parseJobFilters,
  type JobListFilters,
} from "@/lib/jobs/queries";

export const metadata: Metadata = {
  title: "Open Positions",
  description:
    "Search and filter open jobs at 3J Infotech Solutions by domain, location, work mode, job type, and experience.",
};

export const dynamic = "force-dynamic";

function buildPageHref(filters: JobListFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.domain) params.set("domain", filters.domain);
  if (filters.location) params.set("location", filters.location);
  if (filters.work_mode) params.set("work_mode", filters.work_mode);
  if (filters.job_type) params.set("job_type", filters.job_type);
  if (filters.exp) params.set("exp", filters.exp);
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/jobs?${query}` : "/jobs";
}

function JobsGridFallback() {
  return (
    <div
      className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
    >
      {Array.from({ length: 6 }).map((_, idx) => (
        <JobCardSkeleton key={idx} />
      ))}
    </div>
  );
}

async function JobsListResults({ filters }: { filters: JobListFilters }) {
  const result = await listPublicJobs(filters);

  if (result.jobs.length === 0) {
    return (
      <div className="border-border bg-card mt-10 rounded-xl border p-10 text-center">
        <h2 className="text-brand-navy text-lg font-semibold">
          No matching positions found
        </h2>
        <p className="text-muted-foreground mt-2 text-sm">
          Try removing one or more filters or broadening your search keywords.
        </p>
        <div className="mt-5">
          <Link href="/jobs">
            <Button variant="outline">Reset all filters</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <p className="text-muted-foreground mt-3 text-sm">
        {result.total} {result.total === 1 ? "opening" : "openings"} matching
        your criteria.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {result.jobs.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
      </div>

      {result.totalPages > 1 && (
        <nav
          aria-label="Jobs pagination"
          className="border-border mt-7 flex items-center justify-between border-t pt-5"
        >
          <p className="text-muted-foreground text-sm">
            Page {result.page} of {result.totalPages}
          </p>
          <div className="flex items-center gap-2">
            {result.page > 1 ? (
              <Link href={buildPageHref(filters, result.page - 1)}>
                <Button variant="outline" size="sm">
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </Button>
              </Link>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </Button>
            )}

            {result.page < result.totalPages ? (
              <Link href={buildPageHref(filters, result.page + 1)}>
                <Button variant="outline" size="sm">
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            ) : (
              <Button variant="outline" size="sm" disabled>
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </nav>
      )}
    </>
  );
}

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedParams = await searchParams;
  const filters = parseJobFilters(resolvedParams);
  const domains = await getActiveDomainsWithCounts();

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-8">
      <div className="mb-4">
        <h1 className="text-brand-navy text-3xl font-bold tracking-tight">
          Open Positions
        </h1>
      </div>

      <JobsFilters filters={filters} domains={domains} />

      <Suspense fallback={<JobsGridFallback />}>
        <JobsListResults filters={filters} />
      </Suspense>
    </div>
  );
}
