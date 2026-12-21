import { describe, expect, it } from "vitest";
import { buildJobPostingJsonLd, serializeJsonLd } from "./json-ld";
import type { PublicJobDetail } from "./queries";

const baseJob: PublicJobDetail = {
  id: "job-123",
  title: "Senior Full-Stack Engineer",
  slug: "senior-full-stack-engineer",
  location: "Bengaluru, India",
  work_mode: "remote",
  job_type: "full_time",
  experience_min: 4,
  experience_max: 7,
  salary_min: 1800000,
  salary_max: 2500000,
  salary_currency: "INR",
  salary_period: "year",
  show_salary: false,
  openings: 2,
  closing_date: "2027-01-15",
  published_at: "2026-12-20T00:00:00Z",
  created_at: "2026-12-20T00:00:00Z",
  domain: {
    id: "d1",
    name: "Software Engineering",
    slug: "software-engineering",
  },
  jd_html: "<p>Build apps</p><script>evil()</script>",
  requirements: "Next.js & TypeScript",
  status: "published",
};

describe("buildJobPostingJsonLd", () => {
  it("builds valid JobPosting schema without baseSalary when show_salary is false", () => {
    const ld = buildJobPostingJsonLd(
      baseJob,
      "https://jobs.3jinfotechsolutions.com"
    );
    expect(ld["@type"]).toBe("JobPosting");
    expect(ld.jobLocationType).toBe("TELECOMMUTE");
    expect(ld.baseSalary).toBeUndefined();
    expect(String(ld.description)).not.toContain("<script");
  });

  it("includes baseSalary when show_salary is true and escapes script breakouts", () => {
    const ld = buildJobPostingJsonLd(
      { ...baseJob, show_salary: true, title: "Engineer </script><script>" },
      "https://jobs.3jinfotechsolutions.com"
    );
    expect(ld.baseSalary).toBeDefined();
    const serialized = serializeJsonLd(ld);
    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script>");
  });
});
