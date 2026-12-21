import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Learn about careers and engineering culture at 3J Infotech Solutions.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="text-brand-navy text-3xl font-bold tracking-tight">
        About 3J Infotech Solutions
      </h1>
      <p className="text-muted-foreground leading-relaxed">
        3J Infotech Solutions builds dependable software, cloud infrastructure,
        and digital platforms for growing businesses. Our hiring portal connects
        engineers, cloud specialists, analysts, and designers directly with our
        internal hiring team — with zero third-party agency clutter.
      </p>
      <p className="text-muted-foreground leading-relaxed">
        We value clear communication, craftsmanship, security-first thinking,
        and fast iteration. Every application submitted here goes straight into
        our internal recruiting pipeline.
      </p>
      <div className="pt-2">
        <Link href="/jobs">
          <Button>Explore Open Positions</Button>
        </Link>
      </div>
    </div>
  );
}
