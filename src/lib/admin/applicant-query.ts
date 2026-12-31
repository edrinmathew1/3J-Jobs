import { z } from "zod";
import { APPLICATION_STATUSES } from "@/lib/validation/crm";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseMultiParam } from "./filters";
import {
  defaultOrder,
  sortColumns,
  type ApplicantSortKey,
} from "./applicant-options";

const date = z.union([z.literal(""), z.iso.date()]);
const fields = z.object({
  view: z.enum(["active", "trash"]).default("active"),
  q: z.string().trim().default(""),
  jobIds: z.array(z.uuid()),
  domainIds: z.array(z.uuid()),
  statuses: z.array(z.enum(APPLICATION_STATUSES)),
  expMin: z
    .string()
    .trim()
    .refine((v) => !v || (Number.isFinite(Number(v)) && Number(v) >= 0))
    .default(""),
  from: date.default(""),
  to: date.default(""),
  page: z.coerce.number().int().min(1).max(40000000).default(1),
  order: z
    .array(
      z.tuple([
        z.custom<ApplicantSortKey>(
          (v) => typeof v === "string" && Object.hasOwn(sortColumns, v)
        ),
        z.enum(["asc", "desc"]),
      ])
    )
    .max(7),
});
export function parseApplicants(sp: URLSearchParams) {
  const multi = (key: string) => parseMultiParam(sp.getAll(key));
  const { order, ...params } = fields.parse({
    ...Object.fromEntries(sp),
    jobIds: multi("jobId"),
    domainIds: multi("domainId"),
    statuses: multi("status"),
    order: multi("sort").map((s) => s.split(".")),
  });
  return {
    ...params,
    order: order.length
      ? order.map(([key, dir]) => ({ key, dir }))
      : defaultOrder,
  };
}
export function applicantQuery(
  db: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  f: ReturnType<typeof parseApplicants>,
  count: boolean
) {
  let query = db
    .from("crm_applicants")
    .select(
      "id,job_id,domain_id,full_name,email,phone,experience_years,qualification,expected_salary,salary_currency,salary_period,additional_remarks,status,consent_at,created_at,job_title,domain_name",
      count ? { count: "exact" } : {}
    );
  query =
    f.view === "trash"
      ? query.not("deleted_at", "is", null)
      : query.is("deleted_at", null);
  if (f.jobIds.length) query = query.in("job_id", f.jobIds);
  if (f.domainIds.length) query = query.in("domain_id", f.domainIds);
  if (f.statuses.length) query = query.in("status", f.statuses);
  if (f.expMin) query = query.gte("experience_years", Number(f.expMin));
  if (f.from) query = query.gte("created_at", f.from + "T00:00:00Z");
  if (f.to) query = query.lte("created_at", f.to + "T23:59:59.999999Z");
  // PostgreSQL's literal prefix keeps punctuation (including * and %) searchable.
  if (f.q) query = query.filter("search_text", "imatch", "***=" + f.q);
  for (const { key, dir } of f.order)
    query = query.order(sortColumns[key], {
      ascending: dir === "asc",
      nullsFirst: false,
    });
  return query.order("id", { ascending: false });
}
