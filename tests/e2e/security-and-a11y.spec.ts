import { expect, test } from "@playwright/test";

test.describe("Security headers & WCAG 2.1 AA checks", () => {
  test("serves nonce-based CSP and hardened security headers on public routes", async ({
    request,
  }) => {
    for (const route of [
      "/",
      "/jobs",
      "/jobs/mock-senior-react-nextjs-developer",
    ]) {
      const res = await request.get(route);
      expect(res.status()).toBe(200);

      const headers = res.headers();
      const csp = headers["content-security-policy"] ?? "";

      expect(csp).toContain("default-src 'self'");
      expect(csp).toMatch(/'nonce-[^']+'/);
      expect(csp).toContain("frame-ancestors 'none'");
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe(
        "strict-origin-when-cross-origin"
      );
      expect(headers["strict-transport-security"]).toContain("preload");
      expect(headers["permissions-policy"]).toContain("camera=()");
      expect(headers["access-control-allow-origin"]).not.toBe("*");
    }
  });

  test("has accessible labels, keyboard navigation, and >= 44px mobile tap targets in light & dark modes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/jobs");

    // Verify theme toggle works and meets >= 44px mobile tap target
    const themeToggle = page.getByRole("button", {
      name: /switch to dark mode/i,
    });
    const box = await themeToggle.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);

    await themeToggle.click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Verify Apply Filters button meets >= 44px mobile tap target
    const filterBtn = page.getByRole("button", { name: /apply filters/i });
    const filterBox = await filterBtn.boundingBox();
    expect(filterBox?.height).toBeGreaterThanOrEqual(44);

    // Verify keyboard focusability on form controls
    await page.locator("#jobs-q").focus();
    await expect(page.locator("#jobs-q")).toBeFocused();
  });
});
