import type { Metadata } from "next";
import Link from "next/link";
import { Calendar, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireVerifiedCandidate } from "@/lib/auth/session";
import type { ApplicationStatus } from "@/lib/supabase/database.types";

export const metadata: Metadata = {
  title: "My Applications",
  description:
    "Track the status of your applications at 3J Infotech Solutions.",
};

export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<ApplicationStatus, string> = {
  new: "New",
  reviewed: "Reviewed",
  shortlisted: "Shortlisted",
  interview: "Interview",
  offered: "Offered",
  hired: "Hired",
  rejected: "Rejected",
};

const STATUS_VARIANT: Record<
  ApplicationStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  new: "secondary",
  reviewed: "outline",
  shortlisted: "default",
  interview: "default",
  offered: "default",
  hired: "default",
  rejected: "destructive",
};

export default async function MyApplicationsPage() {
  const { supabase, user } = await requireVerifiedCandidate(
    "/my-applications",
    { ensureProfileAndLink: false }
  );

  const { data: applications } = await supabase
    .from("applications")
    .select(
      "id, status, created_at, experience_years, expected_salary, salary_currency, salary_period, job:jobs(title, slug, location), domain:domains(name)"
    )
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const items = (applications ?? []) as unknown as Array<{
    id: string;
    status: ApplicationStatus;
    created_at: string;
    experience_years: number;
    expected_salary: number | null;
    salary_currency: string;
    salary_period: string;
    job: { title: string; slug: string; location: string } | null;
    domain: { name: string } | null;
  }>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-brand-navy text-2xl font-bold tracking-tight">
          My Applications
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Track the live status of roles you applied to (including earlier guest
          applications linked to your verified email).
        </p>
      </div>

      {items.length > 0 ? (
        <div className="grid gap-4">
          {items.map((app) => (
            <Card key={app.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-lg">
                    {app.job ? (
                      <Link
                        href={`/jobs/${app.job.slug}`}
                        className="text-brand-navy hover:text-primary hover:underline"
                      >
                        {app.job.title}
                      </Link>
                    ) : (
                      "Position"
                    )}
                  </CardTitle>
                  <Badge variant={STATUS_VARIANT[app.status]}>
                    {STATUS_LABELS[app.status]}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="text-muted-foreground flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                {app.job?.location && <span>{app.job.location}</span>}
                {app.domain?.name && <span>{app.domain.name}</span>}
                <span>{app.experience_years} yrs exp</span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Applied{" "}
                  {new Date(app.created_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="py-10 text-center">
          <CardContent className="space-y-4">
            <span className="bg-secondary text-primary mx-auto flex h-12 w-12 items-center justify-center rounded-xl">
              <FileText className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-brand-navy text-lg font-semibold">
                No applications yet
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Explore current openings and apply in seconds using your saved
                profile.
              </p>
            </div>
            <Link href="/jobs">
              <Button>Browse Open Positions</Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
