import Link from "next/link";
import { ArrowRight, Calendar, Clock, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatClosingDate,
  formatExperienceRange,
  formatJobType,
  formatSalaryRange,
  formatWorkMode,
} from "@/lib/jobs/format";
import type { PublicJobSummary } from "@/lib/jobs/queries";

export function JobCard({ job }: { job: PublicJobSummary }) {
  const salaryLabel = formatSalaryRange({
    showSalary: job.show_salary,
    min: job.salary_min,
    max: job.salary_max,
    currency: job.salary_currency,
    period: job.salary_period,
  });

  return (
    <Card className="flex h-full flex-col transition-shadow hover:shadow-md">
      <CardHeader className="p-4 pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {job.domain ? (
            <Badge variant="secondary" className="text-primary">
              {job.domain.name}
            </Badge>
          ) : (
            <span />
          )}
          <Badge variant="outline">{formatWorkMode(job.work_mode)}</Badge>
        </div>
        <CardTitle className="text-brand-navy mt-1.5 text-base leading-snug sm:text-lg">
          <Link
            href={`/jobs/${job.slug}`}
            className="hover:text-primary focus-visible:underline focus-visible:outline-none"
          >
            {job.title}
          </Link>
        </CardTitle>
      </CardHeader>

      <CardContent className="text-muted-foreground flex-1 space-y-1.5 px-4 pt-0 pb-3 text-sm">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <MapPin
              className="text-primary h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            {job.location}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock
              className="text-primary h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            {formatJobType(job.job_type)} •{" "}
            {formatExperienceRange(job.experience_min, job.experience_max)}
          </span>
        </div>

        {salaryLabel && (
          <p className="text-foreground font-medium">{salaryLabel}</p>
        )}

        <p className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Apply by {formatClosingDate(job.closing_date)}
        </p>
      </CardContent>

      <CardFooter className="border-border/60 border-t px-4 py-2">
        <Link
          href={`/jobs/${job.slug}`}
          className="text-primary inline-flex min-h-11 w-full items-center justify-between text-sm font-semibold hover:underline"
        >
          <span>View Job & Apply</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </CardFooter>
    </Card>
  );
}
