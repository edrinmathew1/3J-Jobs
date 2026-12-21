import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "./page";

vi.mock("@/lib/jobs/queries", () => ({
  getActiveDomainsWithCounts: vi.fn(async () => [
    {
      id: "d1",
      name: "Software Engineering",
      slug: "software-engineering",
      jobCount: 1,
    },
  ]),
  getFeaturedJobs: vi.fn(async () => [
    {
      id: "j1",
      title: "Senior Full-Stack Engineer",
      slug: "senior-full-stack-engineer",
      location: "Bengaluru, India",
      work_mode: "hybrid",
      job_type: "full_time",
      experience_min: 4,
      experience_max: 8,
      salary_min: null,
      salary_max: null,
      salary_currency: "INR",
      salary_period: "year",
      show_salary: false,
      openings: 2,
      closing_date: "2027-02-01",
      published_at: "2026-12-20T00:00:00Z",
      created_at: "2026-12-20T00:00:00Z",
      domain: {
        id: "d1",
        name: "Software Engineering",
        slug: "software-engineering",
      },
    },
  ]),
}));

describe("HomePage", () => {
  it("renders hero search, domain categories, and featured jobs", async () => {
    const jsx = await HomePage();
    render(jsx);

    expect(
      screen.getByRole("heading", { name: /Build Your Career With/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("search", { name: "Search open jobs" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Software Engineering/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Senior Full-Stack Engineer" })
    ).toBeInTheDocument();
  });
});
