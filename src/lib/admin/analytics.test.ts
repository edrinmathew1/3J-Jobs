import { describe, expect, it } from "vitest";
import {
  computeDashboardAnalytics,
  parseAnalyticsRange,
  type AnalyticsJobRow,
} from "./analytics";

describe("dashboard analytics engine", () => {
  const now = new Date("2026-12-21T12:00:00Z");

  const jobs: AnalyticsJobRow[] = [
    {
      id: "j1",
      title: "Full-Stack Engineer",
      slug: "full-stack-engineer",
      status: "published",
      openings: 2,
      closing_date: "2027-01-30",
      created_at: "2026-12-01T10:00:00Z",
    },
    {
      id: "j2",
      title: "Draft Designer",
      slug: "draft-designer",
      status: "draft",
      openings: 1,
      closing_date: null,
      created_at: "2026-12-02T10:00:00Z",
    },
  ];

  const summary = {
    today: now.toISOString().slice(0, 10),
    jobs: jobs.map((j) => ({ ...j, applicantCount: j.id === "j1" ? 2 : 0 })),
    stages: { new: 1, shortlisted: 1 },
    previous: { reviewed: 1 },
    trend: { "2026-12-19": 1, "2026-12-20": 1 },
  };
  it("includes older months and totals above 500", () => {
    const result = computeDashboardAnalytics(
      {
        ...summary,
        stages: { new: 6500 },
        previous: {},
        trend: { "2020-01-01": 6100, "2026-12-01": 400 },
      },
      "all"
    );
    expect(result.totalApplicants).toBe(6500);
    expect(result.trend.reduce((n, p) => n + p.count, 0)).toBe(6500);
  });
  it("parses analytics range safely with 30d default", () => {
    expect(parseAnalyticsRange("7d")).toBe("7d");
    expect(parseAnalyticsRange("90d")).toBe("90d");
    expect(parseAnalyticsRange("invalid")).toBe("30d");
  });

  it("computes active jobs, apply rate, shortlist rate, review rate, and trend buckets", () => {
    const res = computeDashboardAnalytics(summary, "7d");
    expect(res.activeJobsCount).toBe(1);
    expect(res.totalOpenings).toBe(2);
    expect(res.totalApplicants).toBe(2); // a1 and a2 within 7 days
    expect(res.prevApplicants).toBe(1); // a3 within previous 7 days
    expect(res.applicantsDeltaPct).toBe(100);
    expect(res.applyRatePerJob).toBe(2);
    expect(res.shortlistRatePct).toBe(50);
    expect(res.reviewedRatePct).toBe(50);
    expect(res.newAwaitingCount).toBe(1);
    expect(res.trend).toHaveLength(7);
    expect(res.stageCounts.shortlisted).toBe(1);
  });
});
