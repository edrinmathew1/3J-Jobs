// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isNeverCacheUrl, isPublicJobsPage } from "@/lib/pwa/cache-rules";

describe("sw cache security rules", () => {
  it("never caches sensitive routes, personal APIs, or Supabase signed URLs", () => {
    expect(
      isNeverCacheUrl(new URL("https://jobs.3jinfotechsolutions.com/admin"))
    ).toBe(true);
    expect(
      isNeverCacheUrl(
        new URL("https://jobs.3jinfotechsolutions.com/admin/applicants")
      )
    ).toBe(true);
    expect(
      isNeverCacheUrl(new URL("https://jobs.3jinfotechsolutions.com/account"))
    ).toBe(true);
    expect(
      isNeverCacheUrl(
        new URL("https://jobs.3jinfotechsolutions.com/my-applications")
      )
    ).toBe(true);
    expect(
      isNeverCacheUrl(
        new URL("https://jobs.3jinfotechsolutions.com/auth/callback")
      )
    ).toBe(true);
    expect(
      isNeverCacheUrl(
        new URL("https://jobs.3jinfotechsolutions.com/api/health")
      )
    ).toBe(true);
    expect(
      isNeverCacheUrl(
        new URL(
          "https://xyz.supabase.co/storage/v1/object/sign/resumes/user/cv.pdf?token=abc"
        )
      )
    ).toBe(true);
    expect(
      isNeverCacheUrl(
        new URL("https://jobs.3jinfotechsolutions.com/jobs/dev-role/apply")
      )
    ).toBe(true);
  });

  it("caches only public job pages (/, /jobs, /jobs/[slug])", () => {
    expect(
      isPublicJobsPage(new URL("https://jobs.3jinfotechsolutions.com/"))
    ).toBe(true);
    expect(
      isPublicJobsPage(new URL("https://jobs.3jinfotechsolutions.com/jobs"))
    ).toBe(true);
    expect(
      isPublicJobsPage(
        new URL("https://jobs.3jinfotechsolutions.com/jobs/senior-engineer")
      )
    ).toBe(true);
    expect(
      isPublicJobsPage(
        new URL(
          "https://jobs.3jinfotechsolutions.com/jobs/senior-engineer/apply"
        )
      )
    ).toBe(false);
    expect(
      isPublicJobsPage(new URL("https://jobs.3jinfotechsolutions.com/account"))
    ).toBe(false);
  });
});
