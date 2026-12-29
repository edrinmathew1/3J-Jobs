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
    try {
      const admin = createSupabaseAdminClient();
      const { data } = await admin
        .from("domains")
        .select("id, name")
        .order("name", { ascending: true });
      return data ?? [];
    } catch {
      return [];
    }
  },
  ["crm-domain-options"],
  { revalidate: 60, tags: ["domains"] }
);

/** Cached list of job titles for CRM filter dropdowns (revalidated by `jobs` tag). */
export const getCachedCrmJobOptions = unstable_cache(
  async (): Promise<JobOption[]> => {
    try {
      const admin = createSupabaseAdminClient();
      const { data } = await admin
        .from("jobs")
        .select("id, title")
        .order("title", { ascending: true });
      return data ?? [];
    } catch {
      return [];
    }
  },
  ["crm-job-options"],
  { revalidate: 60, tags: ["jobs"] }
);
