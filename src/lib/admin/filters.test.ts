import { describe, expect, it } from "vitest";
import {
  buildApplicantsExportHref,
  filterAdminApplicants,
  filterAdminJobs,
  parseMultiParam,
} from "./filters";

describe("CRM multi-filters helpers", () => {
  it("parses repeated and comma-separated query parameters without duplicates", () => {
    expect(parseMultiParam(undefined)).toEqual([]);
    expect(parseMultiParam("new, shortlisted")).toEqual(["new", "shortlisted"]);
    expect(parseMultiParam(["new,reviewed", "reviewed", "hired"])).toEqual([
      "new",
      "reviewed",
      "hired",
    ]);
  });

  it("filters CRM jobs across multiple domains and multiple statuses", () => {
    const jobs = [
      {
        title: "Senior Next.js Dev",
        location: "Remote",
        status: "published" as const,
        domain: { id: "d1", name: "Engineering" },
      },
      {
        title: "Cloud Architect",
        location: "Bengaluru",
        status: "draft" as const,
        domain: { id: "d2", name: "Cloud & DevOps" },
      },
      {
        title: "HR Generalist",
        location: "Chennai",
        status: "closed" as const,
        domain: { id: "d3", name: "People Ops" },
      },
    ];

    expect(
      filterAdminJobs(jobs, {
        q: "",
        domainIds: ["d1", "d2"],
        statuses: ["published", "draft"],
      }).map((j) => j.title)
    ).toEqual(["Senior Next.js Dev", "Cloud Architect"]);

    expect(
      filterAdminJobs(jobs, {
        q: "cloud",
        domainIds: ["d1", "d2"],
        statuses: ["draft"],
      }).map((j) => j.title)
    ).toEqual(["Cloud Architect"]);
  });

  it("filters CRM applicants across multiple domains, statuses, jobs, and experience", () => {
    const rows = [
      {
        full_name: "Ananya Krishnan",
        email: "ananya@example.com",
        phone: "+919876543210",
        experience_years: 4,
        status: "new",
        created_at: "2026-12-20T10:00:00Z",
        job: { id: "j1", title: "Next.js Engineer" },
        domain: { id: "d1", name: "Engineering" },
      },
      {
        full_name: "Rahul Nair",
        email: "rahul@example.com",
        phone: "+919876543211",
        experience_years: 6,
        status: "shortlisted",
        created_at: "2026-12-22T10:00:00Z",
        job: { id: "j2", title: "Cloud Lead" },
        domain: { id: "d2", name: "Cloud" },
      },
      {
        full_name: "Meera Joshi",
        email: "meera@example.com",
        phone: "+919876543212",
        experience_years: 2,
        status: "rejected",
        created_at: "2026-12-23T10:00:00Z",
        job: { id: "j3", title: "QA Analyst" },
        domain: { id: "d3", name: "QA" },
      },
    ];

    const matched = filterAdminApplicants(rows, {
      q: "",
      jobIds: ["j1", "j2"],
      domainIds: ["d1", "d2"],
      statuses: ["new", "shortlisted"],
      expMin: "4",
      from: "2026-12-19",
      to: "2026-12-25",
    });
    expect(matched.map((r) => r.full_name)).toEqual([
      "Ananya Krishnan",
      "Rahul Nair",
    ]);

    expect(
      buildApplicantsExportHref({
        q: "rahul",
        jobIds: ["j1", "j2"],
        domainIds: ["d1", "d2"],
        statuses: ["new", "shortlisted"],
        expMin: "4",
        from: "",
        to: "",
      })
    ).toBe(
      "/api/admin/applicants/export?q=rahul&jobId=j1%2Cj2&domainId=d1%2Cd2&status=new%2Cshortlisted&expMin=4"
    );
  });
});
