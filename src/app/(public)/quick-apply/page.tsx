import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  QuickApplyList,
  type QuickApplyJobItem,
} from "@/components/jobs/QuickApplyList";
import { formatSalaryRange } from "@/lib/jobs/format";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Quick Apply — Fast Applications",
  description:
    "Browse all open positions and apply in one click using your saved candidate profile.",
};

export const dynamic = "force-dynamic";

export default async function QuickApplyPage() {
  const publicClient = createSupabasePublicClient();
  const todayIso = new Date().toISOString().slice(0, 10);

  let jobs: QuickApplyJobItem[] = [];
  if (publicClient) {
    const { data } = await publicClient
      .from("jobs")
      .select(
        "id, title, slug, salary_min, salary_max, salary_currency, salary_period, show_salary, domain:domains(name)"
      )
      .eq("status", "published")
      .or(`closing_date.is.null,closing_date.gte.${todayIso}`)
      .order("published_at", { ascending: false, nullsFirst: false });

    const rows = (data ?? []) as unknown as Array<{
      id: string;
      title: string;
      slug: string;
      salary_min: number | null;
      salary_max: number | null;
      salary_currency: string;
      salary_period: "year" | "month" | "hour";
      show_salary: boolean;
      domain: { name: string } | null;
    }>;

    jobs = rows.map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      domainName: row.domain?.name ?? null,
      salaryLabel: formatSalaryRange({
        showSalary: row.show_salary,
        min: row.salary_min,
        max: row.salary_max,
        currency: row.salary_currency,
        period: row.salary_period,
      }),
    }));
  }

  let isSignedIn = false;
  let hasCompleteProfile = false;
  let initialAppliedJobIds: string[] = [];

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user && user.email_confirmed_at) {
      isSignedIn = true;
      const [{ data: profile }, { data: apps }] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, phone, email, qualification, resume_path")
          .eq("id", user.id)
          .maybeSingle(),
        supabase.from("applications").select("job_id").eq("user_id", user.id),
      ]);

      hasCompleteProfile = Boolean(
        profile?.full_name?.trim() &&
        profile?.phone?.trim() &&
        profile?.email?.trim() &&
        profile?.qualification?.trim() &&
        profile?.resume_path
      );
      initialAppliedJobIds = (apps ?? []).map((a) => a.job_id);
    }
  } catch {
    isSignedIn = false;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="text-primary inline-flex min-h-11 items-center gap-1.5 text-sm font-medium hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Home
      </Link>

      <div className="mt-3 mb-6">
        <h1 className="text-brand-navy text-3xl font-bold tracking-tight">
          Fast Applications
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Review all open positions and submit an application in one click using
          your saved profile and resume.
        </p>
      </div>

      <QuickApplyList
        jobs={jobs}
        initialAppliedJobIds={initialAppliedJobIds}
        isSignedIn={isSignedIn}
        hasCompleteProfile={hasCompleteProfile}
      />
    </div>
  );
}
