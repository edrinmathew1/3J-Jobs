import { expect, test } from "@playwright/test";

test.describe("PWA Install UI", () => {
  test("captures beforeinstallprompt on Chromium and triggers prompt on click", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      (window as unknown as Record<string, unknown>).__installPromptCalled = 0;
    });

    await page.goto("/", { waitUntil: "networkidle" });

    await expect(async () => {
      await page.evaluate(() => {
        const ev = new Event("beforeinstallprompt") as Event & {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: string; platform: string }>;
        };
        ev.prompt = async () => {
          const win = window as unknown as Record<string, number>;
          win.__installPromptCalled = (win.__installPromptCalled ?? 0) + 1;
        };
        ev.userChoice = Promise.resolve({
          outcome: "accepted",
          platform: "web",
        });
        window.dispatchEvent(ev);
      });

      await expect(
        page.getByRole("button", { name: /download app/i }).first()
      ).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });

    const installBtn = page
      .getByRole("button", { name: /download app/i })
      .first();
    await installBtn.click();

    const installDialog = page.getByRole("dialog", {
      name: /install 3j jobs app/i,
    });
    await expect(installDialog).toBeVisible();
    await expect(installDialog.getByText(/dpdp act 2023/i)).toBeVisible();
    await installDialog
      .getByRole("button", { name: /continue & install/i })
      .click();

    const calls = await page.evaluate(
      () => (window as unknown as Record<string, number>).__installPromptCalled
    );
    expect(calls).toBe(1);
  });

  test("opens iOS install modal on iOS Safari user agent", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();

    await page.goto("/");

    await page.getByRole("button", { name: /open menu/i }).click();

    const installBtn = page
      .getByRole("navigation", { name: /mobile navigation/i })
      .getByRole("button", { name: /download app/i });
    await expect(installBtn).toBeVisible();
    await installBtn.click();

    const dialog = page.getByRole("dialog", { name: /install 3j jobs/i });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/1\. tap share/i)).toBeVisible();
    await expect(dialog.getByText(/2\. add to home screen/i)).toBeVisible();
    await expect(dialog.getByText(/3\. tap add/i)).toBeVisible();
    await expect(dialog.getByText(/app storage & data notice/i)).toBeVisible();

    await dialog.getByRole("button", { name: /got it/i }).click();
    await expect(dialog).toBeHidden();

    await context.close();
  });

  test("hides install button in standalone display mode", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        value: () => ({
          matches: true,
          media: "(display-mode: standalone)",
          addEventListener: () => {},
          removeEventListener: () => {},
        }),
      });
    });

    await page.goto("/");
    await expect(
      page.getByRole("button", { name: /download app/i })
    ).toHaveCount(0);
  });

  test("shows cookie & data collection prompt for new users and persists dismissal", async ({
    page,
  }) => {
    await page.goto("/");
    const banner = page.getByRole("region", {
      name: /cookie and data privacy notice/i,
    });
    await expect(banner).toBeVisible({ timeout: 10_000 });
    await banner.getByRole("button", { name: /accept all/i }).click();
    await expect(banner).toBeHidden();

    await page.reload();
    await expect(banner).toHaveCount(0);
  });
});
