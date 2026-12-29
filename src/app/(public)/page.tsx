import Link from "next/link";
import {
  ArrowRight,
  Building2,
  FolderKanban,
  Search,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { FeaturedJobsCarousel } from "@/components/jobs/FeaturedJobsCarousel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getActiveDomainsWithCounts,
  getFeaturedJobs,
} from "@/lib/jobs/queries";

export const revalidate = 60;

export default async function HomePage() {
  const [domains, featuredJobs] = await Promise.all([
    getActiveDomainsWithCounts(),
    getFeaturedJobs(6),
  ]);

  return (
    <div>
      {/* Hero with search bar */}
      <section className="px-4 py-12 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-4xl text-center">
          <Badge variant="secondary" className="text-primary mb-4 px-3 py-1">
            3J Infotech Solutions • Careers Portal
          </Badge>
          <h1 className="text-brand-navy text-3xl font-extrabold tracking-tight sm:text-5xl">
            Build Your Career With{" "}
            <span className="text-primary">3J Infotech Solutions</span>
          </h1>
          <p className="text-muted-foreground mx-auto mt-4 max-w-2xl text-base sm:text-lg">
            Browse verified openings across engineering, cloud, QA, data, and
            design. Apply in under two minutes as a guest or registered
            candidate.
          </p>

          <form
            method="GET"
            action="/jobs"
            className="border-border bg-card mx-auto mt-8 flex max-w-2xl flex-col gap-3 rounded-xl border p-2 shadow-sm sm:flex-row"
            role="search"
            aria-label="Search open jobs"
          >
            <div className="relative flex-1">
              <Search
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                name="q"
                type="search"
                aria-label="Search job titles or skills"
                placeholder="Search role, skill, or keyword (e.g. Next.js, AWS)"
                className="text-foreground h-11 w-full rounded-lg bg-transparent pr-3 pl-9 text-sm focus-visible:outline-none"
              />
            </div>
            <Button type="submit" size="lg" className="sm:px-6">
              Search Jobs
            </Button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link href="/jobs">
              <Button variant="outline" size="sm" className="rounded-full px-5">
                View All Open Roles
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link href="/quick-apply">
              <Button size="sm" className="rounded-full px-5">
                Quick Apply
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Domain categories */}
      {domains.length > 0 && (
        <section
          aria-labelledby="domains-heading"
          className="mx-auto max-w-6xl px-4 py-12 sm:px-6"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2
                id="domains-heading"
                className="text-brand-navy text-2xl font-bold tracking-tight"
              >
                Explore by Domain
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Jump straight to openings in your area of expertise.
              </p>
            </div>
            <Link
              href="/jobs"
              className="text-primary text-sm font-semibold hover:underline"
            >
              All domains
            </Link>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {domains.map((domain) => (
              <Link
                key={domain.id}
                href={`/jobs?domain=${encodeURIComponent(domain.slug)}`}
                className="group border-border bg-card hover:border-primary/50 hover:bg-brand-ice/50 flex items-center justify-between rounded-xl border p-4 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="bg-secondary text-primary flex h-10 w-10 items-center justify-center rounded-lg">
                    <FolderKanban className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-brand-navy group-hover:text-primary font-semibold">
                    {domain.name}
                  </span>
                </div>
                <Badge variant="outline">
                  {domain.jobCount} {domain.jobCount === 1 ? "role" : "roles"}
                </Badge>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured open roles */}
      <section
        aria-labelledby="featured-jobs-heading"
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6"
      >
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="featured-jobs-heading"
              className="text-brand-navy text-2xl font-bold tracking-tight"
            >
              Featured Openings
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Latest active positions at 3J Infotech Solutions.
            </p>
          </div>
          <Link
            href="/jobs"
            className="text-primary text-sm font-semibold hover:underline"
          >
            See all jobs
          </Link>
        </div>

        {featuredJobs.length > 0 ? (
          <FeaturedJobsCarousel jobs={featuredJobs} />
        ) : (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>No active openings right now</CardTitle>
              <CardDescription>
                Check back soon or create a candidate profile to stay ready for
                upcoming roles.
              </CardDescription>
            </CardHeader>
          </Card>
        )}
      </section>

      {/* Value props */}
      <section className="px-4 py-12 sm:px-6">
        <div className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-3">
          <Link href="/quick-apply" className="block">
            <Card className="h-full">
              <CardHeader>
                <Building2
                  className="text-primary mb-2 h-6 w-6"
                  aria-hidden="true"
                />
                <CardTitle>Fast Applications</CardTitle>
                <CardDescription>
                  Autofill your profile and resume or apply directly as a guest
                  in a clean mobile-first flow.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/privacy" className="block">
            <Card className="h-full">
              <CardHeader>
                <ShieldCheck
                  className="text-primary mb-2 h-6 w-6"
                  aria-hidden="true"
                />
                <CardTitle>Privacy First</CardTitle>
                <CardDescription>
                  Private resume storage, explicit DPDP consent controls, and
                  strict row-level access protection.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/install-app" className="block">
            <Card className="h-full">
              <CardHeader>
                <Smartphone
                  className="text-primary mb-2 h-6 w-6"
                  aria-hidden="true"
                />
                <CardTitle>Installable PWA</CardTitle>
                <CardDescription>
                  Designed for low-end Android phones and iOS Safari with
                  offline job browsing support.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        </div>
      </section>
    </div>
  );
}
