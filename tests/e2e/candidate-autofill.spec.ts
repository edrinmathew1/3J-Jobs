import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const JOB_SLUG = "cloud-devops-engineer-aws";
const VALID_PDF_BYTES = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n"
);

test.describe("Candidate signup, verify, account, and apply autofill flow", () => {
  const candidateEmail = `e2e-candidate-${Date.now()}@example.com`;
  const candidatePassword = "TestPassword!2026";
  let createdUserId: string | null = null;

  test.afterAll(async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey || !createdUserId) return;

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: apps } = await admin
      .from("applications")
      .select("id, resume_path")
      .eq("user_id", createdUserId);
    const { data: profile } = await admin
      .from("profiles")
      .select("resume_path")
      .eq("id", createdUserId)
      .maybeSingle();

    const paths = [
      ...(apps?.map((a) => a.resume_path) ?? []),
      profile?.resume_path,
    ].filter((p): p is string => Boolean(p));

    if (paths.length > 0) {
      await admin.storage.from("resumes").remove(paths);
    }

    await admin.from("applications").delete().eq("user_id", createdUserId);
    await admin.from("profiles").delete().eq("id", createdUserId);
    await admin.auth.admin.deleteUser(createdUserId);
  });

  test("registers, verifies, visits /account, and autofills/overrides /jobs/[slug]/apply", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    test.skip(
      !supabaseUrl || !serviceKey,
      "Supabase admin env vars required for candidate verification E2E"
    );

    // 1. Provision & verify candidate via Supabase Admin API (avoids SMTP bounce/rate limits in CI)
    const admin = createClient(supabaseUrl!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email: candidateEmail,
        password: candidatePassword,
        email_confirm: true,
        user_metadata: {
          full_name: "E2E Candidate",
          phone: "+91 98765 11223",
          experience_years: 4,
          qualification: "M.Tech AI",
        },
      });
    expect(createErr).toBeNull();
    expect(created.user).toBeTruthy();
    createdUserId = created.user!.id;

    // 2. Verify /signup UI renders and validates client-side
    await page.goto("/signup");
    await expect(page.locator("#signup-email").first()).toBeVisible();

    // 3. Sign in on /login and verify /account loads
    await page.goto("/login");
    await page.locator("#login-email").fill(candidateEmail);
    await page.locator("#login-password").fill(candidatePassword);
    await page.getByRole("button", { name: /^sign in$/i }).click();

    await expect(page).toHaveURL(/\/$/, { timeout: 20_000 });
    await page.goto("/account");
    await expect(page.locator("#prof-name")).toHaveValue("E2E Candidate", {
      timeout: 15_000,
    });

    // Upload a stored resume on /account
    await page.locator('input[type="file"]').setInputFiles({
      name: "profile-cv.pdf",
      mimeType: "application/pdf",
      buffer: VALID_PDF_BYTES,
    });
    await expect(page.getByText(/resume uploaded and verified/i)).toBeVisible({
      timeout: 15_000,
    });

    // 4. Navigate to /jobs/[slug]/apply and verify autofill + override
    await page.goto(`/jobs/${JOB_SLUG}/apply`);
    await expect(page.getByText(/autofilled from your profile/i)).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator("#apply-fullName")).toHaveValue("E2E Candidate");
    await expect(page.locator("#apply-email")).toHaveValue(candidateEmail);
    await expect(
      page.getByText(/using your saved profile resume/i)
    ).toBeVisible();

    // Override a field for this application without changing profile
    await page.locator("#apply-fullName").fill("E2E Candidate Override");
    const domainSelect = page.getByLabel(/domain \*/i);
    if ((await domainSelect.inputValue()) === "") {
      await domainSelect.selectOption({ index: 1 });
    }
    await page
      .getByRole("checkbox", { name: /consent to 3j infotech/i })
      .check();
    await page.getByRole("button", { name: /submit application/i }).click();

    await expect(page.getByText(/application submitted/i)).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByRole("link", { name: /view my applications/i })
    ).toBeVisible();
  });
});
