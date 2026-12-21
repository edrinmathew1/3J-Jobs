import { Briefcase } from "lucide-react";

interface PageLoadingSkeletonProps {
  title?: string;
  cards?: number;
}

export function PageLoadingSkeleton({
  title = "Loading 3J Infotech Careers...",
  cards = 3,
}: PageLoadingSkeletonProps) {
  return (
    <div
      className="mx-auto max-w-5xl px-4 py-12 sm:px-6"
      role="status"
      aria-live="polite"
      aria-label={title}
    >
      <div className="mb-8 flex items-center gap-3">
        <span className="bg-primary/15 text-primary flex h-10 w-10 animate-pulse items-center justify-center rounded-xl">
          <Briefcase className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="space-y-2">
          <div className="bg-muted h-5 w-52 animate-pulse rounded" />
          <div className="bg-muted h-3.5 w-36 animate-pulse rounded" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="border-border bg-card space-y-3 rounded-xl border p-5"
          >
            <div className="bg-muted h-4 w-24 animate-pulse rounded-full" />
            <div className="bg-muted h-5 w-3/4 animate-pulse rounded" />
            <div className="bg-muted h-4 w-full animate-pulse rounded" />
            <div className="bg-muted h-4 w-2/3 animate-pulse rounded" />
          </div>
        ))}
      </div>
      <span className="sr-only">{title}</span>
    </div>
  );
}
