import { describe, expect, it } from "vitest";
import {
  isAdminProtectedPath,
  isCandidateProtectedPath,
  resolveHostRouting,
} from "./middleware-logic";

describe("middleware host routing & protection", () => {
  it("rewrites crm subdomain traffic to /admin/* and blocks /admin on public site host", () => {
    expect(
      resolveHostRouting({
        host: "crm.3jinfotechsolutions.com",
        pathname: "/applicants",
        siteHost: "jobs.3jinfotechsolutions.com",
        crmHost: "crm.3jinfotechsolutions.com",
      })
    ).toEqual({ kind: "rewrite", pathname: "/admin/applicants" });

    expect(
      resolveHostRouting({
        host: "jobs.3jinfotechsolutions.com",
        pathname: "/admin",
        siteHost: "jobs.3jinfotechsolutions.com",
        crmHost: "crm.3jinfotechsolutions.com",
      })
    ).toEqual({ kind: "not_found" });

    expect(
      resolveHostRouting({
        host: "localhost:3000",
        pathname: "/admin",
        siteHost: "jobs.3jinfotechsolutions.com",
        crmHost: "crm.3jinfotechsolutions.com",
      })
    ).toEqual({ kind: "next" });
  });

  it("identifies protected candidate and admin paths accurately", () => {
    expect(isCandidateProtectedPath("/account")).toBe(true);
    expect(isCandidateProtectedPath("/my-applications")).toBe(true);
    expect(isCandidateProtectedPath("/jobs")).toBe(false);

    expect(isAdminProtectedPath("/admin")).toBe(true);
    expect(isAdminProtectedPath("/admin/applicants")).toBe(true);
    expect(isAdminProtectedPath("/admin/login")).toBe(false);
    expect(isAdminProtectedPath("/admin/2fa")).toBe(false);
  });
});
