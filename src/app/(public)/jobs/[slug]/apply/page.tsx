import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  JobApplicationForm,
  type InitialCandidateProfile,
} from "@/components/forms/JobApplicationForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicEnv } from "@/lib/env";
import { isJobAcceptingApplications } from "@/lib/jobs/format";
import {
  getActiveDomainsWithCounts,
  getPublicJobBySlug,
} from "@/lib/jobs/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ApplyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [job, domains] = await Promise.all([
    getPublicJobBySlug(slug),
    getActiveDomainsWithCounts(),
  ]);

  if (!job) {
    notFound();
  }

  const canApply = isJobAcceptingApplications(job.status, job.closing_date);
  const env = getPublicEnv();

  let initialProfile: InitialCandidateProfile | null = null;
  if (canApply) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && user.email_confirmed_at) {
        const { data: profile } = await supabase
          .from("profiles")
          .select(
            "full_name, phone, email, domain_id, expected_salary, salary_currency, salary_period, experience_years, qualification, resume_path, resume_updated_at"
          )
          .eq("id", user.id)
          .maybeSingle();

        if (profile) {
          initialProfile = {
            fullName: profile.full_name,
            phone: profile.phone ?? "",
            email: profile.email,
            domainId: profile.domain_id ?? "",
            expectedSalary: profile.expected_salary,
            salaryCurrency: profile.salary_currency === "USD" ? "USD" : "INR",
            salaryPeriod: profile.salary_period === "month" ? "month" : "year",
            experienceYears: profile.experience_years ?? 0,
            qualification: profile.qualification ?? "",
            resumePath: profile.resume_path,
            resumeUpdatedAt: profile.resume_updated_at,
          };
        }
      }
    } catch {
      initialProfile = null;
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Link
        href={`/jobs/${job.slug}`}
        className="text-primary inline-flex min-h-11 items-center gap-1.5 text-sm font-medium hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to job description
      </Link>

      <div className="mt-4">
        {canApply ? (
          <JobApplicationForm
            job={{
              id: job.id,
              title: job.title,
              slug: job.slug,
              location: job.location,
              domainId: job.domain?.id ?? null,
              domainName: job.domain?.name ?? null,
            }}
            domains={domains.map((d) => ({ id: d.id, name: d.name }))}
            turnstileSiteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
            initialProfile={initialProfile}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Applications Closed — {job.title}</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground space-y-4 text-sm">
              <p>
                Applications for this role are currently closed because the
                closing date has passed or the position is no longer accepting
                submissions.
              </p>
              <Link href="/jobs">
                <Button variant="outline" className="h-11">
                  Browse Other Positions
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
