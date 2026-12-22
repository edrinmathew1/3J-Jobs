import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { JobListFilters, PublicDomain } from "@/lib/jobs/queries";

interface JobsFiltersProps {
  filters: JobListFilters;
  domains: PublicDomain[];
}

export function JobsFilters({ filters, domains }: JobsFiltersProps) {
  const hasActiveFilters = Boolean(
    filters.q ||
    filters.domain ||
    filters.location ||
    filters.work_mode ||
    filters.job_type ||
    filters.exp ||
    filters.sort !== "newest"
  );

  return (
    <form
      method="GET"
      action="/jobs"
      className="border-border bg-card rounded-xl border p-3.5 shadow-xs sm:p-4"
      aria-label="Filter open jobs"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label
            htmlFor="jobs-q"
            className="text-muted-foreground mb-1.5 block text-xs font-medium"
          >
            Search role or skill
          </label>
          <div className="relative">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="jobs-q"
              name="q"
              type="search"
              defaultValue={filters.q ?? ""}
              placeholder="e.g. Next.js, DevOps, Playwright..."
              className="border-input bg-background text-foreground focus-visible:ring-ring h-11 w-full rounded-md border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="jobs-domain"
            className="text-muted-foreground mb-1.5 block text-xs font-medium"
          >
            Domain
          </label>
          <select
            id="jobs-domain"
            name="domain"
            defaultValue={filters.domain ?? ""}
            className="border-input bg-background text-foreground focus-visible:ring-ring h-11 w-full rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            <option value="">All domains</option>
            {domains.map((domain) => (
              <option key={domain.id} value={domain.slug}>
                {domain.name} ({domain.jobCount})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="jobs-location"
            className="text-muted-foreground mb-1.5 block text-xs font-medium"
          >
            Location
          </label>
          <input
            id="jobs-location"
            name="location"
            type="text"
            defaultValue={filters.location ?? ""}
            placeholder="e.g. Bengaluru, Kochi"
            className="border-input bg-background text-foreground focus-visible:ring-ring h-11 w-full rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="jobs-work-mode"
            className="text-muted-foreground mb-1.5 block text-xs font-medium"
          >
            Work mode
          </label>
          <select
            id="jobs-work-mode"
            name="work_mode"
            defaultValue={filters.work_mode ?? ""}
            className="border-input bg-background text-foreground focus-visible:ring-ring h-11 w-full rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            <option value="">Any mode</option>
            <option value="onsite">On-site</option>
            <option value="hybrid">Hybrid</option>
            <option value="remote">Remote</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="jobs-type"
            className="text-muted-foreground mb-1.5 block text-xs font-medium"
          >
            Job type
          </label>
          <select
            id="jobs-type"
            name="job_type"
            defaultValue={filters.job_type ?? ""}
            className="border-input bg-background text-foreground focus-visible:ring-ring h-11 w-full rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            <option value="">Any type</option>
            <option value="full_time">Full-time</option>
            <option value="part_time">Part-time</option>
            <option value="contract">Contract</option>
            <option value="internship">Internship</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="jobs-exp"
            className="text-muted-foreground mb-1.5 block text-xs font-medium"
          >
            Experience
          </label>
          <select
            id="jobs-exp"
            name="exp"
            defaultValue={filters.exp ?? ""}
            className="border-input bg-background text-foreground focus-visible:ring-ring h-11 w-full rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            <option value="">Any experience</option>
            <option value="fresher">Fresher (0–1 yr)</option>
            <option value="1-3">1–3 years</option>
            <option value="3-5">3–5 years</option>
            <option value="5+">5+ years</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="jobs-sort"
            className="text-muted-foreground mb-1.5 block text-xs font-medium"
          >
            Sort by
          </label>
          <select
            id="jobs-sort"
            name="sort"
            defaultValue={filters.sort}
            className="border-input bg-background text-foreground focus-visible:ring-ring h-11 w-full rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            <option value="newest">Newest first</option>
            <option value="closing_soon">Closing soon</option>
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button type="submit">Apply Filters</Button>
          {hasActiveFilters && (
            <Link href="/jobs">
              <Button type="button" variant="ghost">
                Clear all
              </Button>
            </Link>
          )}
        </div>
      </div>
    </form>
  );
}
