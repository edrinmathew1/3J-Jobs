import Link from "next/link";
import { ArrowRight, Building2, ShieldCheck, Smartphone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function HomePage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-20">
      <div className="mx-auto max-w-3xl text-center">
        <Badge variant="secondary" className="text-primary mb-4 px-3 py-1">
          3J Infotech Solutions • Hiring Portal
        </Badge>
        <h1 className="text-brand-navy text-3xl font-extrabold tracking-tight sm:text-5xl">
          Build Your Career With{" "}
          <span className="text-primary">3J Infotech Solutions</span>
        </h1>
        <p className="text-muted-foreground mt-4 text-base sm:text-lg">
          Browse verified openings, apply in under two minutes as a guest or
          registered candidate, and track every stage of your application.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/jobs">
            <Button size="lg" className="w-full sm:w-auto">
              Browse Open Positions
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
          <Link href="/account">
            <Button variant="outline" size="lg" className="w-full sm:w-auto">
              Candidate Profile
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-16 grid gap-6 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <Building2
              className="text-primary mb-2 h-6 w-6"
              aria-hidden="true"
            />
            <CardTitle>Fast Applications</CardTitle>
            <CardDescription>
              Autofill your profile and resume or apply directly as a guest in a
              clean mobile-first flow.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <ShieldCheck
              className="text-primary mb-2 h-6 w-6"
              aria-hidden="true"
            />
            <CardTitle>Privacy First</CardTitle>
            <CardDescription>
              Private resume storage, explicit DPDP consent controls, and strict
              row-level access protection.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <Smartphone
              className="text-primary mb-2 h-6 w-6"
              aria-hidden="true"
            />
            <CardTitle>Installable PWA</CardTitle>
            <CardDescription>
              Designed for low-end Android phones and iOS Safari with offline
              job browsing support.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </section>
  );
}
