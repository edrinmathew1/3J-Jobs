import { unstable_cache } from "next/cache";
import { z } from "zod";
import { escapeIlikePattern } from "@/lib/security/redact";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import type {
  JobStatus,
  JobType,
  SalaryPeriod,
  WorkMode,
} from "@/lib/supabase/database.types";

export interface PublicDomain {
  id: string;
  name: string;
  slug: string;
  jobCount: number;
}

export interface PublicJobSummary {
  id: string;
  title: string;
  slug: string;
  location: string;
  work_mode: WorkMode;
  job_type: JobType;
  experience_min: number;
  experience_max: number | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  salary_period: SalaryPeriod;
  show_salary: boolean;
  openings: number;
  closing_date: string | null;
  published_at: string | null;
  created_at: string;
  domain: {
    id: string;
    name: string;
    slug: string;
  } | null;
}

export interface PublicJobDetail extends PublicJobSummary {
  jd_html: string;
  requirements: string;
  status: JobStatus;
}

export const jobFiltersSchema = z.object({
  q: z.string().trim().max(100).optional(),
  domain: z.string().trim().max(80).optional(),
  location: z.string().trim().max(80).optional(),
  work_mode: z.enum(["onsite", "hybrid", "remote"]).optional(),
  job_type: z
    .enum(["full_time", "part_time", "contract", "internship"])
    .optional(),
  exp: z.enum(["fresher", "1-3", "3-5", "5+"]).optional(),
  sort: z.enum(["newest", "closing_soon"]).default("newest"),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

export type JobListFilters = z.infer<typeof jobFiltersSchema>;

export interface JobListResult {
  jobs: PublicJobSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const JOB_SUMMARY_COLUMNS =
  "id, title, slug, location, work_mode, job_type, experience_min, experience_max, salary_min, salary_max, salary_currency, salary_period, show_salary, openings, closing_date, published_at, created_at, domain:domains(id, name, slug)";

const PAGE_SIZE = 12;

export function parseJobFilters(
  raw: Record<string, string | string[] | undefined>
): JobListFilters {
  const first = (key: string): string | undefined => {
    const val = raw[key];
    const str = Array.isArray(val) ? val[0] : val;
    return str && str.trim().length > 0 ? str.trim() : undefined;
  };

  const parsed = jobFiltersSchema.safeParse({
    q: first("q"),
    domain: first("domain"),
    location: first("location"),
    work_mode: first("work_mode"),
    job_type: first("job_type"),
    exp: first("exp"),
    sort: first("sort"),
    page: first("page"),
  });

  if (!parsed.success) {
    return { sort: "newest", page: 1 };
  }
  return parsed.data;
}

const fetchDomainsCached = unstable_cache(
  async (): Promise<PublicDomain[]> => {
    const supabase = createSupabasePublicClient();
    if (!supabase) return [];

    const [
      { data: domains, error: domErr },
      { data: activeJobs, error: jobsErr },
    ] = await Promise.all([
      supabase
        .from("domains")
        .select("id, name, slug")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase.from("jobs").select("domain_id"),
    ]);

    if (domErr || jobsErr || !domains) {
      throw new Error("Failed to fetch public domains");
    }

    const countByDomain = new Map<string, number>();
    for (const row of activeJobs ?? []) {
      countByDomain.set(
        row.domain_id,
        (countByDomain.get(row.domain_id) ?? 0) + 1
      );
    }

    return domains.map((d) => ({
      id: d.id,
      name: d.name,
      slug: d.slug,
      jobCount: countByDomain.get(d.id) ?? 0,
    }));
  },
  ["public-domains-with-counts"],
  { tags: ["domains", "jobs"], revalidate: 60 }
);

export async function getActiveDomainsWithCounts(): Promise<PublicDomain[]> {
  try {
    return await fetchDomainsCached();
  } catch {
    return [];
  }
}

const fetchFeaturedJobsCached = unstable_cache(
  async (limit = 6): Promise<PublicJobSummary[]> => {
    const supabase = createSupabasePublicClient();
    if (!supabase) return [];

    const { data, error } = await supabase
      .from("jobs")
      .select(JOB_SUMMARY_COLUMNS)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error || !data) {
      throw new Error("Failed to fetch featured jobs");
    }
    return data as unknown as PublicJobSummary[];
  },
  ["public-featured-jobs"],
  { tags: ["jobs"], revalidate: 60 }
);

export async function getFeaturedJobs(limit = 6): Promise<PublicJobSummary[]> {
  try {
    return await fetchFeaturedJobsCached(limit);
  } catch {
    return [];
  }
}

export async function listPublicJobs(
  filters: JobListFilters
): Promise<JobListResult> {
  const supabase = createSupabasePublicClient();
  if (!supabase) {
    return {
      jobs: [],
      total: 0,
      page: filters.page,
      pageSize: PAGE_SIZE,
      totalPages: 0,
    };
  }

  let domainIdFilter: string | null = null;
  if (filters.domain) {
    const { data: domainRow } = await supabase
      .from("domains")
      .select("id")
      .eq("slug", filters.domain)
      .maybeSingle();

    if (!domainRow) {
      return {
        jobs: [],
        total: 0,
        page: filters.page,
        pageSize: PAGE_SIZE,
        totalPages: 0,
      };
    }
    domainIdFilter = domainRow.id;
  }

  let query = supabase
    .from("jobs")
    .select(JOB_SUMMARY_COLUMNS, { count: "exact" });

  if (filters.q) {
    query = query.textSearch("search_vector", filters.q, {
      type: "websearch",
      config: "english",
    });
  }

  if (domainIdFilter) {
    query = query.eq("domain_id", domainIdFilter);
  }

  if (filters.location) {
    query = query.ilike(
      "location",
      `%${escapeIlikePattern(filters.location)}%`
    );
  }

  if (filters.work_mode) {
    query = query.eq("work_mode", filters.work_mode);
  }

  if (filters.job_type) {
    query = query.eq("job_type", filters.job_type);
  }

  if (filters.exp === "fresher") {
    query = query.lte("experience_min", 1);
  } else if (filters.exp === "1-3") {
    query = query
      .lte("experience_min", 3)
      .or("experience_max.is.null,experience_max.gte.1");
  } else if (filters.exp === "3-5") {
    query = query
      .lte("experience_min", 5)
      .or("experience_max.is.null,experience_max.gte.3");
  } else if (filters.exp === "5+") {
    query = query.or("experience_max.is.null,experience_max.gte.5");
  }

  if (filters.sort === "closing_soon") {
    query = query
      .order("closing_date", { ascending: true, nullsFirst: false })
      .order("published_at", { ascending: false, nullsFirst: false });
  } else {
    query = query
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
  }

  const from = (filters.page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  query = query.range(from, to);

  const { data, count, error } = await query;
  if (error || !data) {
    return {
      jobs: [],
      total: 0,
      page: filters.page,
      pageSize: PAGE_SIZE,
      totalPages: 0,
    };
  }

  const total = count ?? data.length;
  return {
    jobs: data as unknown as PublicJobSummary[],
    total,
    page: filters.page,
    pageSize: PAGE_SIZE,
    totalPages: Math.ceil(total / PAGE_SIZE),
  };
}

export async function getPublicJobBySlug(
  slug: string
): Promise<PublicJobDetail | null> {
  try {
    return await unstable_cache(
      async (): Promise<PublicJobDetail | null> => {
        const supabase = createSupabasePublicClient();
        if (!supabase) return null;

        const { data, error } = await supabase
          .from("jobs")
          .select(`${JOB_SUMMARY_COLUMNS}, jd_html, requirements, status`)
          .eq("slug", slug)
          .maybeSingle();

        if (error) {
          throw new Error("Failed to fetch job detail");
        }
        if (!data) return null;
        return data as unknown as PublicJobDetail;
      },
      [`public-job-${slug}`],
      { tags: ["jobs", `job:${slug}`], revalidate: 60 }
    )();
  } catch {
    return null;
  }
}
