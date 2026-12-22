import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const JOB_SLUG = "mock-senior-react-nextjs-developer";
const VALID_PDF_BYTES = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n"
);

test.describe("Guest application flow", () => {
  const guestEmail = `e2e-guest-${Date.now()}@example.com`;

  test.afterAll(async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) return;

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: rows } = await admin
      .from("applications")
      .select("id, resume_path")
      .eq("email", guestEmail);

    if (rows && rows.length > 0) {
      const paths = rows
        .map((r) => r.resume_path)
        .filter((p): p is string => Boolean(p));
      if (paths.length > 0) {
        await admin.storage.from("resumes").remove(paths);
      }
      await admin.from("applications").delete().eq("email", guestEmail);
    }
  });

  test("submits a guest application with PDF upload and blocks duplicate submission", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.goto(`/jobs/${JOB_SLUG}/apply`);

    await page.getByLabel(/full name/i).fill("E2E Guest Applicant");
    await page.getByLabel(/phone number/i).fill("+91 98765 43210");
    await page.getByLabel(/email address/i).fill(guestEmail);

    const domainSelect = page.getByLabel(/domain \*/i);
    if ((await domainSelect.inputValue()) === "") {
      await domainSelect.selectOption({ index: 1 });
    }

    await page.getByLabel(/years of experience/i).fill("3");
    await page.getByLabel(/highest qualification/i).fill("B.Tech CS");
    await page.getByLabel(/expected salary/i).fill("1200000");

    await page.locator("#apply-resume-file").setInputFiles({
      name: "guest-resume.pdf",
      mimeType: "application/pdf",
      buffer: VALID_PDF_BYTES,
    });

    await expect(page.getByText(/guest-resume\.pdf/i).first()).toBeVisible({
      timeout: 15_000,
    });

    await page
      .getByRole("checkbox", { name: /consent to 3j infotech/i })
      .check();
    await page.getByRole("button", { name: /submit application/i }).click();

    await expect(page.getByText(/application submitted/i)).toBeVisible({
      timeout: 20_000,
    });

    // Revisit and verify duplicate guard
    await page.goto(`/jobs/${JOB_SLUG}/apply`);
    await page.getByLabel(/full name/i).fill("E2E Guest Applicant");
    await page.getByLabel(/phone number/i).fill("+91 98765 43210");
    await page.getByLabel(/email address/i).fill(guestEmail);
    if ((await domainSelect.inputValue()) === "") {
      await domainSelect.selectOption({ index: 1 });
    }
    await page.getByLabel(/years of experience/i).fill("3");
    await page.getByLabel(/highest qualification/i).fill("B.Tech CS");
    await page.locator("#apply-resume-file").setInputFiles({
      name: "guest-resume-2.pdf",
      mimeType: "application/pdf",
      buffer: VALID_PDF_BYTES,
    });
    await expect(page.getByText(/guest-resume-2\.pdf/i).first()).toBeVisible({
      timeout: 15_000,
    });
    await page
      .getByRole("checkbox", { name: /consent to 3j infotech/i })
      .check();
    await page.getByRole("button", { name: /submit application/i }).click();

    await expect(
      page.getByText(/already applied for this position/i)
    ).toBeVisible({ timeout: 20_000 });
  });
});
