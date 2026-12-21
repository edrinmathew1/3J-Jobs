import { expect, test } from "@playwright/test";

test.describe("3J Infotech Portal & CRM Security E2E", () => {
  test("renders public home and jobs portal with security headers and accessible headings", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const cspErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (
        msg.type() === "error" &&
        msg.text().toLowerCase().includes("content security policy")
      ) {
        cspErrors.push(msg.text());
      }
    });

    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    const headers = response?.headers() ?? {};
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["content-security-policy"]).toContain(
      "frame-ancestors 'none'"
    );

    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "3J Infotech"
    );

    const jobsRes = await page.goto("/jobs");
    expect(jobsRes?.status()).toBe(200);
    await expect(page.locator("body")).not.toContainText(
      "mock-senior-react-nextjs-developer"
    );
    expect(pageErrors).toEqual([]);
    expect(cspErrors).toEqual([]);
  });

  test("toggles the glassmorphic Login / Sign Up card cleanly", async ({
    page,
  }) => {
    await page.goto("/login");
    const flipCard = page.locator("[data-flipped]");
    await expect(flipCard).toHaveAttribute("data-flipped", "false");

    await page.getByRole("tab", { name: "Sign Up" }).click();
    await expect(flipCard).toHaveAttribute("data-flipped", "true");
  });

  test("protects CRM routes and sensitive API endpoints from unauthenticated access", async ({
    page,
    request,
  }) => {
    for (const crmPath of [
      "/admin",
      "/admin/profile",
      "/admin/jobs",
      "/admin/applicants",
      "/admin/staff",
      "/admin/audit",
    ]) {
      await page.goto(crmPath);
      expect(page.url()).toContain("/admin/login");
    }

    const exportRes = await request.get("/api/admin/applicants/export");
    expect(exportRes.status()).toBe(401);

    const badResumeRes = await request.get("/api/admin/resumes/not-a-uuid");
    expect(badResumeRes.status()).toBe(400);
  });
});
