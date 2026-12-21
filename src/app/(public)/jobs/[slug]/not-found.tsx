import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function JobNotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
      <h1 className="text-brand-navy text-2xl font-bold">
        Position Unavailable
      </h1>
      <p className="text-muted-foreground mt-3 text-sm">
        This job posting may have been closed, expired, or removed. Browse our
        current open positions to find your next role.
      </p>
      <div className="mt-6">
        <Link href="/jobs">
          <Button>Browse Open Jobs</Button>
        </Link>
      </div>
    </div>
  );
}
