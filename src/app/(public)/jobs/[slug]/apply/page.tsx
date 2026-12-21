import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isJobAcceptingApplications } from "@/lib/jobs/format";
import { getPublicJobBySlug } from "@/lib/jobs/queries";

export default async function ApplyPlaceholderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const job = await getPublicJobBySlug(slug);
  if (!job) {
    notFound();
  }

  const canApply = isJobAcceptingApplications(job.status, job.closing_date);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Link
        href={`/jobs/${job.slug}`}
        className="text-primary inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to job description
      </Link>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Apply for {job.title}</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground space-y-4 text-sm">
          {canApply ? (
            <p>
              The full application form (profile autofill, private resume
              upload, Turnstile verification, and confirmation email) will be
              connected in Phase 4.
            </p>
          ) : (
            <p>
              Applications for this role are currently closed because the
              closing date has passed.
            </p>
          )}
          <Link href="/jobs">
            <Button variant="outline">Browse Other Positions</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
