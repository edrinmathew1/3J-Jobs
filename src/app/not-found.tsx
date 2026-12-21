import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="from-brand-ice/60 to-background flex min-h-[75vh] flex-col items-center justify-center bg-gradient-to-b px-4 text-center">
      <span className="bg-secondary text-primary flex h-14 w-14 items-center justify-center rounded-2xl">
        <SearchX className="h-7 w-7" aria-hidden="true" />
      </span>
      <p className="text-primary mt-4 text-xs font-bold tracking-widest uppercase">
        Error 404
      </p>
      <h1 className="text-brand-navy mt-2 text-3xl font-extrabold tracking-tight">
        Page Not Found
      </h1>
      <p className="text-muted-foreground mt-2 max-w-md text-sm">
        The page you are looking for may have moved or no longer exists. Explore
        open roles at 3J Infotech Solutions below.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link href="/">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back Home
          </Button>
        </Link>
        <Link href="/jobs">
          <Button>Browse Open Jobs</Button>
        </Link>
      </div>
    </div>
  );
}
