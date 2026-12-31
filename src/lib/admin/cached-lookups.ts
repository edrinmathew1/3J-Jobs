import "server-only";
import { unstable_cache } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface DomainOption {
  id: string;
  name: string;
}

export interface JobOption {
  id: string;
  title: string;
}

/** Cached list of all domains for CRM filter dropdowns (revalidated by `domains` tag). */
export const getCachedCrmDomains = unstable_cache(
  async (): Promise<DomainOption[]> => {
    const admin = createSupabaseAdminClient();
    const options = [];
    for (;;) {
      const { data, error, count } = await admin
        .from("domains")
        .select("id, name", { count: "exact" })
        .order("name")
        .order("id")
        .range(options.length, options.length + 499);
      if (error) throw error;
      options.push(...data);
      if (!data.length || options.length >= (count ?? 0)) return options;
    }
  },
  ["crm-domain-options"],
  { revalidate: 60, tags: ["domains"] }
);

/** Cached list of job titles for CRM filter dropdowns (revalidated by `jobs` tag). */
export const getCachedCrmJobOptions = unstable_cache(
  async (): Promise<JobOption[]> => {
    const admin = createSupabaseAdminClient();
    const options = [];
    for (;;) {
      const { data, error, count } = await admin
        .from("jobs")
        .select("id, title", { count: "exact" })
        .order("title")
        .order("id")
        .range(options.length, options.length + 499);
      if (error) throw error;
      options.push(...data);
      if (!data.length || options.length >= (count ?? 0)) return options;
    }
  },
  ["crm-job-options"],
  { revalidate: 60, tags: ["jobs"] }
);
