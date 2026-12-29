import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import {
  ApplicantsWorkspace,
  type ApplicantListRow,
} from "@/components/admin/ApplicantsWorkspace";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { isAdminRole, requireActiveStaff } from "@/lib/auth/staff";
import { sanitizeFilterSearch } from "@/lib/security/redact";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { APPLICATION_STATUSES } from "@/lib/validation/crm";

const uuidSchema = z.string().uuid();

export const metadata: Metadata = {
  title: "Applicants",
};

export const dynamic = "force-dynamic";

export default async function AdminApplicantsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const staff = await requireActiveStaff();
  const params = await searchParams;
  const view = params.view === "trash" ? "trash" : "active";
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const jobId = typeof params.jobId === "string" ? params.jobId.trim() : "";
  const domainId =
    typeof params.domainId === "string" ? params.domainId.trim() : "";
  const status = typeof params.status === "string" ? params.status.trim() : "";
  const expMin = typeof params.expMin === "string" ? params.expMin.trim() : "";
  const from = typeof params.from === "string" ? params.from.trim() : "";
  const to = typeof params.to === "string" ? params.to.trim() : "";

  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("applications")
    .select(
      "id, full_name, email, phone, experience_years, qualification, status, created_at, job:jobs(id, title), domain:domains(id, name)"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (view === "trash") {
    query = query.not("deleted_at", "is", null);
  } else {
    query = query.is("deleted_at", null);
  }

  if (jobId && uuidSchema.safeParse(jobId).success) {
    query = query.eq("job_id", jobId);
  }
  if (domainId && uuidSchema.safeParse(domainId).success) {
    query = query.eq("domain_id", domainId);
  }
  if ((APPLICATION_STATUSES as readonly string[]).includes(status)) {
    query = query.eq("status", status as ApplicantListRow["status"]);
  }
  if (expMin && !Number.isNaN(Number(expMin))) {
    query = query.gte("experience_years", Number(expMin));
  }
  if (from) query = query.gte("created_at", `${from}T00:00:00Z`);
  if (to) query = query.lte("created_at", `${to}T23:59:59Z`);
  if (q) {
    const safeQ = sanitizeFilterSearch(q);
    if (safeQ) {
      query = query.or(
        `full_name.ilike.%${safeQ}%,email.ilike.%${safeQ}%,phone.ilike.%${safeQ}%`
      );
    }
  }

  const [
    { data: apps },
    { data: jobs },
    { data: domains },
    { count: trashCount },
  ] = await Promise.all([
    query,
    supabase
      .from("jobs")
      .select("id, title")
      .order("title", { ascending: true }),
    supabase
      .from("domains")
      .select("id, name")
      .order("name", { ascending: true }),
    supabase
      .from("applications")
      .select("id", { count: "exact", head: true })
      .not("deleted_at", "is", null),
  ]);

  const exportParams = new URLSearchParams();
  if (q) exportParams.set("q", q);
  if (jobId) exportParams.set("jobId", jobId);
  if (domainId) exportParams.set("domainId", domainId);
  if (status) exportParams.set("status", status);
  const exportHref = exportParams.toString()
    ? `/api/admin/applicants/export?${exportParams.toString()}`
    : "/api/admin/applicants/export";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Applicants</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Filter candidates, update pipeline stages, review resumes, and
            export CSV.
          </p>
        </div>

        <a href={exportHref}>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
        </a>
      </div>

      <div className="border-border flex items-center gap-2 border-b pb-3">
        <Link
          href="/admin/applicants"
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            view === "active"
              ? "bg-secondary text-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Active Applicants
        </Link>
        <Link
          href="/admin/applicants?view=trash"
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            view === "trash"
              ? "bg-secondary text-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Trash ({trashCount ?? 0})
        </Link>
      </div>

      <form
        method="GET"
        action="/admin/applicants"
        className="border-border grid gap-3 border-b pb-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {view === "trash" && <input type="hidden" name="view" value="trash" />}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search name, email, or phone..."
          className="border-input bg-background h-9 rounded-md border px-3 text-sm sm:col-span-2"
        />

        <select
          name="jobId"
          defaultValue={jobId}
          aria-label="Filter by job"
          className="border-input bg-background h-9 rounded-md border px-3 text-sm"
        >
          <option value="">All jobs</option>
          {(jobs ?? []).map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>

        <select
          name="domainId"
          defaultValue={domainId}
          aria-label="Filter by domain"
          className="border-input bg-background h-9 rounded-md border px-3 text-sm"
        >
          <option value="">All domains</option>
          {(domains ?? []).map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          name="status"
          defaultValue={status}
          aria-label="Filter by pipeline status"
          className="border-input bg-background h-9 rounded-md border px-3 text-sm capitalize"
        >
          <option value="">All statuses</option>
          {APPLICATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <input
          type="number"
          name="expMin"
          min="0"
          step="0.5"
          defaultValue={expMin}
          placeholder="Min exp (yrs)"
          aria-label="Minimum years of experience"
          className="border-input bg-background h-9 rounded-md border px-3 text-sm"
        />

        <input
          type="date"
          name="from"
          defaultValue={from}
          aria-label="Applied from date"
          className="border-input bg-background h-9 rounded-md border px-3 text-sm"
        />

        <input
          type="date"
          name="to"
          defaultValue={to}
          aria-label="Applied to date"
          className="border-input bg-background h-9 rounded-md border px-3 text-sm"
        />

        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-4">
          <Button type="submit" variant="secondary" size="sm">
            Apply filters
          </Button>
          <Link href="/admin/applicants">
            <Button type="button" variant="ghost" size="sm">
              Reset
            </Button>
          </Link>
        </div>
      </form>

      <ApplicantsWorkspace
        initialRows={(apps ?? []) as unknown as ApplicantListRow[]}
        view={view}
        canPermanentDelete={isAdminRole(staff.role)}
      />
    </div>
  );
}
