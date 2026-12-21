import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { JobCard } from "./JobCard";
import type { PublicJobSummary } from "@/lib/jobs/queries";

const sampleJob: PublicJobSummary = {
  id: "1",
  title: "Cloud DevOps Engineer",
  slug: "cloud-devops-engineer",
  location: "Kochi, India",
  work_mode: "onsite",
  job_type: "full_time",
  experience_min: 3,
  experience_max: 6,
  salary_min: 1200000,
  salary_max: 2000000,
  salary_currency: "INR",
  salary_period: "year",
  show_salary: true,
  openings: 1,
  closing_date: "2027-02-01",
  published_at: "2026-12-20T00:00:00Z",
  created_at: "2026-12-20T00:00:00Z",
  domain: { id: "d1", name: "Cloud & DevOps", slug: "cloud-devops" },
};

describe("JobCard", () => {
  it("renders job summary details and salary when show_salary is true", () => {
    render(<JobCard job={sampleJob} />);
    expect(
      screen.getByRole("link", { name: "Cloud DevOps Engineer" })
    ).toHaveAttribute("href", "/jobs/cloud-devops-engineer");
    expect(screen.getByText("Cloud & DevOps")).toBeInTheDocument();
    expect(screen.getByText(/Kochi, India/)).toBeInTheDocument();
    expect(screen.getByText(/12,00,000/)).toBeInTheDocument();
  });

  it("hides salary when show_salary is false", () => {
    render(<JobCard job={{ ...sampleJob, show_salary: false }} />);
    expect(screen.queryByText(/12,00,000/)).not.toBeInTheDocument();
  });
});
