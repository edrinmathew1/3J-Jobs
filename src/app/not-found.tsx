import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-primary text-sm font-semibold uppercase">404</p>
      <h1 className="text-brand-navy mt-2 text-3xl font-bold">
        Page Not Found
      </h1>
      <p className="text-muted-foreground mt-2 max-w-md text-sm">
        The page you requested could not be found. Return to the careers home
        page or browse current openings.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/">
          <Button variant="outline">Home</Button>
        </Link>
        <Link href="/jobs">
          <Button>Browse Open Jobs</Button>
        </Link>
      </div>
    </div>
  );
}
