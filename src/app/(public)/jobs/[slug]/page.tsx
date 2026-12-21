import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  Clock,
  MapPin,
  Users,
} from "lucide-react";
import { ShareJobButton } from "@/components/jobs/ShareJobButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicEnv } from "@/lib/env";
import {
  formatClosingDate,
  formatExperienceRange,
  formatJobType,
  formatSalaryRange,
  formatWorkMode,
  isJobAcceptingApplications,
} from "@/lib/jobs/format";
import { buildJobPostingJsonLd, serializeJsonLd } from "@/lib/jobs/json-ld";
import { getPublicJobBySlug } from "@/lib/jobs/queries";
import { sanitizeJobHtml } from "@/lib/security/sanitize-html";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const job = await getPublicJobBySlug(slug);
  if (!job) {
    return {
      title: "Job Not Found",
    };
  }

  return {
    title: `${job.title} (${job.location})`,
    description: `${formatJobType(job.job_type)} • ${formatWorkMode(job.work_mode)} • ${formatExperienceRange(job.experience_min, job.experience_max)} at 3J Infotech Solutions.`,
  };
}

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const job = await getPublicJobBySlug(slug);

  if (!job) {
    notFound();
  }

  const env = getPublicEnv();
  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const jobUrl = `${baseUrl}/jobs/${job.slug}`;
  const cleanJdHtml = sanitizeJobHtml(job.jd_html);
  const canApply = isJobAcceptingApplications(job.status, job.closing_date);
  const salaryLabel = formatSalaryRange({
    showSalary: job.show_salary,
    min: job.salary_min,
    max: job.salary_max,
    currency: job.salary_currency,
    period: job.salary_period,
  });
  const jsonLd = buildJobPostingJsonLd(job, baseUrl);

  return (
    <div className="pb-24 sm:pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="border-border bg-brand-ice/60 border-b">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <Link
            href="/jobs"
            className="text-primary inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to all jobs
          </Link>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {job.domain && (
              <Badge variant="secondary" className="text-primary">
                {job.domain.name}
              </Badge>
            )}
            <Badge variant="outline">{formatWorkMode(job.work_mode)}</Badge>
            <Badge variant="outline">{formatJobType(job.job_type)}</Badge>
            {!canApply && (
              <Badge variant="destructive">Applications Closed</Badge>
            )}
          </div>

          <h1 className="text-brand-navy mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">
            {job.title}
          </h1>

          <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="text-primary h-4 w-4" aria-hidden="true" />
              {job.location}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="text-primary h-4 w-4" aria-hidden="true" />
              {formatExperienceRange(job.experience_min, job.experience_max)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="text-primary h-4 w-4" aria-hidden="true" />
              {job.openings} {job.openings === 1 ? "opening" : "openings"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="text-primary h-4 w-4" aria-hidden="true" />
              Closing: {formatClosingDate(job.closing_date)}
            </span>
          </div>

          {salaryLabel && (
            <p className="text-brand-navy mt-3 inline-flex items-center gap-1.5 text-sm font-semibold">
              <Briefcase className="text-primary h-4 w-4" aria-hidden="true" />
              Compensation: {salaryLabel}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {canApply ? (
              <Link href={`/jobs/${job.slug}/apply`}>
                <Button size="lg">Apply for this Role</Button>
              </Link>
            ) : (
              <Button size="lg" disabled>
                Applications Closed
              </Button>
            )}
            <ShareJobButton title={job.title} url={jobUrl} />
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-4xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Job Description</CardTitle>
            </CardHeader>
            <CardContent>
              <div
                className="text-foreground [&_a]:text-primary space-y-3 text-sm leading-relaxed [&_a]:underline [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-bold [&_h3]:mt-3 [&_h3]:text-base [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ol]:ml-5 [&_ol]:list-decimal"
                dangerouslySetInnerHTML={{ __html: cleanJdHtml }}
              />
            </CardContent>
          </Card>

          {job.requirements && (
            <Card>
              <CardHeader>
                <CardTitle>Key Requirements</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-line">
                  {job.requirements}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Role Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground text-xs">Work Mode</p>
                <p className="font-medium">{formatWorkMode(job.work_mode)}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Employment Type</p>
                <p className="font-medium">{formatJobType(job.job_type)}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Experience</p>
                <p className="font-medium">
                  {formatExperienceRange(
                    job.experience_min,
                    job.experience_max
                  )}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Closing Date</p>
                <p className="font-medium">
                  {formatClosingDate(job.closing_date)}
                </p>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Sticky mobile Apply bar */}
      <div className="border-border fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 p-3 backdrop-blur sm:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-brand-navy truncate text-sm font-semibold">
              {job.title}
            </p>
            <p className="text-muted-foreground truncate text-xs">
              {job.location}
            </p>
          </div>
          {canApply ? (
            <Link href={`/jobs/${job.slug}/apply`} className="shrink-0">
              <Button size="sm">Apply Now</Button>
            </Link>
          ) : (
            <Button size="sm" disabled className="shrink-0">
              Closed
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
