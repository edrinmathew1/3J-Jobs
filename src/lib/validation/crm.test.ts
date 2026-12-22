import { describe, expect, it } from "vitest";
import {
  applicationStatusUpdateSchema,
  domainSchema,
  inviteStaffSchema,
  jobFormSchema,
  slugifyText,
} from "./crm";

describe("CRM validation schemas", () => {
  const validJob = {
    title: "Staff Backend Engineer",
    slug: "staff-backend-engineer",
    domainId: "11111111-1111-4111-8111-111111111111",
    location: "Bengaluru, India",
    workMode: "hybrid" as const,
    jobType: "full_time" as const,
    experienceMin: 3,
    experienceMax: 6,
    salaryMin: 1500000,
    salaryMax: 2400000,
    salaryCurrency: "INR" as const,
    salaryPeriod: "year" as const,
    showSalary: true,
    openings: 2,
    jdHtml: "<p>Architect reliable APIs and distributed services.</p>",
    requirements: "Node.js, PostgreSQL",
    closingDate: "2027-02-01",
    status: "published" as const,
  };

  it("validates job payloads and catches inverted experience/salary bounds", () => {
    expect(jobFormSchema.safeParse(validJob).success).toBe(true);
    expect(
      jobFormSchema.safeParse({
        ...validJob,
        experienceMin: 8,
        experienceMax: 4,
      }).success
    ).toBe(false);
    expect(
      jobFormSchema.safeParse({
        ...validJob,
        salaryMin: 2500000,
        salaryMax: 1000000,
      }).success
    ).toBe(false);
  });

  it("validates domains, staff invites, status updates, and slugify helper", () => {
    expect(
      domainSchema.safeParse({ name: "AI & ML", slug: "ai-ml", isActive: true })
        .success
    ).toBe(true);
    expect(
      inviteStaffSchema.safeParse({
        email: "hr@3jinfotechsolutions.com",
        role: "recruiter",
      }).success
    ).toBe(true);
    expect(
      applicationStatusUpdateSchema.safeParse({
        applicationIds: ["11111111-1111-4111-8111-111111111111"],
        status: "shortlisted",
      }).success
    ).toBe(true);
    expect(slugifyText("Senior Next.js & TS Engineer!")).toBe(
      "senior-next-js-ts-engineer"
    );
  });
});
