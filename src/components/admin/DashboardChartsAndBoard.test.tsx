import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { computeDashboardAnalytics } from "@/lib/admin/analytics";
import { DashboardChartsAndBoard } from "./DashboardChartsAndBoard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/actions/crm-applicants", () => ({
  updateApplicantsStatusAction: vi.fn(async () => ({ ok: true })),
}));

describe("DashboardChartsAndBoard", () => {
  const applications = [
    {
      id: "a1",
      job_id: "j1",
      full_name: "Ananya Krishnan",
      email: "ananya@example.com",
      experience_years: 4,
      qualification: "B.Tech",
      status: "new" as const,
      created_at: "2026-12-20T10:00:00Z",
      job: { id: "j1", title: "Full-Stack Engineer" },
      domain: { id: "d1", name: "Engineering" },
    },
  ];

  const analytics = computeDashboardAnalytics(
    {
      jobs: [
        {
          applicantCount: 1,
          id: "j1",
          title: "Full-Stack Engineer",
          slug: "full-stack-engineer",
          status: "published",
          openings: 2,
          closing_date: "2027-01-30",
          created_at: "2026-12-01T10:00:00Z",
        },
      ],
      stages: { new: 1 },
      previous: {},
      today: "2026-12-21",
      trend: { "2026-12-20": 1 },
    },
    "30d"
  );

  it("renders trend SVG chart, recent activity tabs, and switches between Board, List, and Jobs views", () => {
    render(
      <DashboardChartsAndBoard
        analytics={analytics}
        initialApplications={applications}
        counts={{ new: 1 }}
      />
    );

    expect(
      screen.getByRole("img", { name: "Applications trend chart" })
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Ananya Krishnan").length
    ).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("tab", { name: "List" }));
    expect(screen.getByText(/B.Tech · 4 yrs/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Jobs \(1\)/ }));
    expect(
      screen.getByRole("columnheader", { name: "Job Title" })
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Full-Stack Engineer").length
    ).toBeGreaterThanOrEqual(2);
  });
});
