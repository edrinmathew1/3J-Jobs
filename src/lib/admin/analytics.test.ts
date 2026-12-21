import { describe, expect, it } from "vitest";
import {
  computeDashboardAnalytics,
  parseAnalyticsRange,
  type AnalyticsApplicationRow,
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

  const applications: AnalyticsApplicationRow[] = [
    {
      id: "a1",
      job_id: "j1",
      full_name: "Ananya",
      email: "a@example.com",
      experience_years: 4,
      qualification: "B.Tech",
      status: "shortlisted",
      created_at: "2026-12-20T10:00:00Z",
      job: { id: "j1", title: "Full-Stack Engineer" },
      domain: { id: "d1", name: "Engineering" },
    },
    {
      id: "a2",
      job_id: "j1",
      full_name: "Rahul",
      email: "r@example.com",
      experience_years: 2,
      qualification: "MCA",
      status: "new",
      created_at: "2026-12-19T10:00:00Z",
      job: { id: "j1", title: "Full-Stack Engineer" },
      domain: { id: "d1", name: "Engineering" },
    },
    {
      id: "a3",
      job_id: "j1",
      full_name: "Priya",
      email: "p@example.com",
      experience_years: 3,
      qualification: "B.Tech",
      status: "reviewed",
      created_at: "2026-12-10T10:00:00Z",
      job: { id: "j1", title: "Full-Stack Engineer" },
      domain: { id: "d1", name: "Engineering" },
    },
  ];

  it("parses analytics range safely with 30d default", () => {
    expect(parseAnalyticsRange("7d")).toBe("7d");
    expect(parseAnalyticsRange("90d")).toBe("90d");
    expect(parseAnalyticsRange("invalid")).toBe("30d");
  });

  it("computes active jobs, apply rate, shortlist rate, review rate, and trend buckets", () => {
    const res = computeDashboardAnalytics({
      jobs,
      applications,
      range: "7d",
      now,
    });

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
