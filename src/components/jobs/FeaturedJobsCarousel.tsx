"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { JobCard } from "@/components/jobs/JobCard";
import type { PublicJobSummary } from "@/lib/jobs/queries";
import { cn } from "@/lib/utils";

export function FeaturedJobsCarousel({ jobs }: { jobs: PublicJobSummary[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(jobs.length > 3);

  const updateScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener("resize", updateScrollButtons);
    return () => window.removeEventListener("resize", updateScrollButtons);
  }, [jobs.length, updateScrollButtons]);

  function scrollByDirection(direction: "prev" | "next") {
    const el = trackRef.current;
    if (!el) return;
    const step = el.clientWidth;
    el.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  }

  return (
    <div className="relative mt-6">
      <button
        type="button"
        onClick={() => scrollByDirection("prev")}
        disabled={!canScrollLeft}
        aria-hidden={!canScrollLeft}
        tabIndex={canScrollLeft ? 0 : -1}
        aria-label="Previous featured jobs"
        className={cn(
          "border-border bg-card text-foreground hover:bg-secondary hover:text-primary focus-visible:ring-ring absolute top-1/2 -left-12 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border shadow-md transition-all duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none sm:inline-flex xl:-left-14",
          canScrollLeft
            ? "scale-100 opacity-100"
            : "pointer-events-none scale-0 opacity-0"
        )}
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>

      <div
        ref={trackRef}
        onScroll={updateScrollButtons}
        className="flex snap-x snap-mandatory [scrollbar-width:none] gap-5 overflow-x-auto scroll-smooth pb-2 [&::-webkit-scrollbar]:hidden"
      >
        {jobs.map((job) => (
          <div
            key={job.id}
            className="w-full shrink-0 snap-start sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)]"
          >
            <JobCard job={job} />
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => scrollByDirection("next")}
        disabled={!canScrollRight}
        aria-hidden={!canScrollRight}
        tabIndex={canScrollRight ? 0 : -1}
        aria-label="Next featured jobs"
        className={cn(
          "border-border bg-card text-foreground hover:bg-secondary hover:text-primary focus-visible:ring-ring absolute top-1/2 -right-12 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border shadow-md transition-all duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none sm:inline-flex xl:-right-14",
          canScrollRight
            ? "scale-100 opacity-100"
            : "pointer-events-none scale-0 opacity-0"
        )}
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
