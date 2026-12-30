import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const VALID_PDF_BYTES = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n"
);

test.describe("CRM <-> Website Full Bidirectional Integration & Analytics", () => {
  const ts = Date.now();
  const recruiterEmail = `e2e-recruiter-${ts}@3jinfotechsolutions.com`;
  const recruiterPassword = "RecruiterPass!2026";
  const jobTitle = `Full Loop Integration Engineer ${ts}`;
  const jobSlug = `full-loop-integration-${ts}`;
  const candidateEmail = `e2e-loop-candidate-${ts}@example.com`;

  let staffAuthUserId: string | null = null;
  let createdJobId: string | null = null;
  let createdAppId: string | null = null;
  let resumePath: string | null = null;

  test.afterAll(async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) return;

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    if (resumePath) {
      await admin.storage.from("resumes").remove([resumePath]);
    }
    if (createdAppId) {
      await admin
        .from("application_notes")
        .delete()
        .eq("application_id", createdAppId);
      await admin.from("applications").delete().eq("id", createdAppId);
    }
    if (createdJobId) {
      await admin.from("jobs").delete().eq("id", createdJobId);
    }
    if (staffAuthUserId) {
      await admin.from("staff").delete().eq("user_id", staffAuthUserId);
      await admin.auth.admin.deleteUser(staffAuthUserId);
    }
  });

  test("posts job in CRM -> appears on Website -> applies -> updates CRM Dashboard KPIs/Analytics/Kanban/Drawer -> closes on Website", async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    test.skip(!url || !serviceKey, "Supabase service key required");

    const admin = createClient(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Provision an ephemeral active recruiter (no TOTP lock) for browser CRM verification
    const { data: userCreated, error: userErr } =
      await admin.auth.admin.createUser({
        email: recruiterEmail,
        password: recruiterPassword,
        email_confirm: true,
        user_metadata: { full_name: "E2E Recruiter" },
      });
    expect(userErr).toBeNull();
    staffAuthUserId = userCreated.user!.id;

    const { error: staffErr } = await admin.from("staff").insert({
      user_id: staffAuthUserId,
      role: "recruiter",
      is_active: true,
    });
    expect(staffErr).toBeNull();

    // Separate contexts: CRM staff session vs Public Website guest session
    const crmContext = await browser.newContext();
    const crmPage = await crmContext.newPage();
    const webContext = await browser.newContext();
    const webPage = await webContext.newPage();

    try {
      // 1. Log in to CRM
      await crmPage.goto("/admin/login");
      await crmPage.locator("#staff-email").fill(recruiterEmail);
      await crmPage.locator("#staff-password").fill(recruiterPassword);
      await crmPage.locator('button[type="submit"]').click();
      await expect(crmPage).toHaveURL(/\/admin$/, { timeout: 25_000 });

      // Read baseline KPI values from CRM Dashboard
      const kpiSection = crmPage.getByRole("region", {
        name: "Recruiting KPIs",
      });
      await expect(kpiSection).toBeVisible();
      const baseActiveJobsText = await kpiSection
        .locator("div")
        .filter({ hasText: "Active Job Listings" })
        .locator("p")
        .first()
        .innerText();
      const baseActiveJobs = Number.parseInt(baseActiveJobsText.trim(), 10);

      const baseApplicantsText = await kpiSection
        .locator("div")
        .filter({ hasText: "Total Applicants" })
        .locator("p")
        .first()
        .innerText();
      const baseApplicants = Number.parseInt(baseApplicantsText.trim(), 10);

      const baseReviewText = await kpiSection
        .locator("div")
        .filter({ hasText: "Review Rate" })
        .first()
        .innerText();
      const baseAwaitingMatch = baseReviewText.match(/(\d+)\s+awaiting/i);
      const baseAwaiting = baseAwaitingMatch
        ? Number.parseInt(baseAwaitingMatch[1]!, 10)
        : 0;

      // 2. Create & publish job via CRM UI (/admin/jobs/new)
      await crmPage.goto("/admin/jobs/new");
      await crmPage.locator("#job-title").fill(jobTitle);
      await crmPage.locator("#job-slug").fill(jobSlug);
      await crmPage.locator("#job-openings").fill("2");
      await crmPage.locator("#job-status").selectOption("published");

      const jdTextbox = crmPage.locator('[role="textbox"]');
      await jdTextbox.click();
      await jdTextbox.fill(
        "Build and scale full-stack enterprise web portals and internal CRM workflows."
      );
      await crmPage
        .locator("#job-req")
        .fill("Next.js 15, TypeScript, PostgreSQL RLS");
      await crmPage.getByRole("button", { name: /create job/i }).click();

      await expect(crmPage).toHaveURL(/\/admin\/jobs$/, { timeout: 25_000 });
      await expect(crmPage.getByText(jobTitle)).toBeVisible();

      const { data: jobRow } = await admin
        .from("jobs")
        .select("id")
        .eq("slug", jobSlug)
        .single();
      createdJobId = jobRow!.id;

      // 3. Verify the job is immediately visible on the Public Website (/jobs and /jobs/[slug])
      await webPage.goto(`/jobs?q=${encodeURIComponent(jobTitle)}`, {
        waitUntil: "networkidle",
      });
      await expect(webPage.getByText(jobTitle).first()).toBeVisible({
        timeout: 15_000,
      });

      await webPage.goto(`/jobs/${jobSlug}`);
      await expect(webPage.getByRole("heading", { level: 1 })).toContainText(
        jobTitle
      );
      await expect(
        webPage.getByText(/full-stack enterprise web portals/i)
      ).toBeVisible();

      // 4. Submit an application on the Website (/jobs/[slug]/apply)
      await webPage.goto(`/jobs/${jobSlug}/apply`);
      await webPage.getByLabel(/full name/i).fill("Ananya Loop Candidate");
      await webPage.getByLabel(/phone number/i).fill("+91 98765 43210");
      await webPage.getByLabel(/email address/i).fill(candidateEmail);
      const domainSelect = webPage.getByLabel(/domain \*/i);
      if ((await domainSelect.inputValue()) === "") {
        await domainSelect.selectOption({ index: 1 });
      }
      await webPage.getByLabel(/years of experience/i).fill("5");
      await webPage.getByLabel(/highest qualification/i).fill("M.Tech CS");
      await webPage.getByLabel(/expected salary/i).fill("1800000");

      await webPage.locator("#apply-resume-file").setInputFiles({
        name: "ananya-loop-cv.pdf",
        mimeType: "application/pdf",
        buffer: VALID_PDF_BYTES,
      });
      await expect(
        webPage.getByText(/ananya-loop-cv\.pdf/i).first()
      ).toBeVisible({ timeout: 15_000 });
      await webPage
        .getByRole("checkbox", { name: /consent to 3j infotech/i })
        .check();
      await webPage
        .getByRole("button", { name: /submit application/i })
        .click();
      await expect(webPage.getByText(/application submitted/i)).toBeVisible({
        timeout: 25_000,
      });

      const { data: appRow } = await admin
        .from("applications")
        .select("id, resume_path")
        .eq("email", candidateEmail)
        .single();
      createdAppId = appRow!.id;
      resumePath = appRow!.resume_path;

      // 5. Verify CRM Dashboard KPIs, Analytics, Trend Chart & Kanban Board reflect the new job + application
      await crmPage.goto("/admin");
      const updatedActiveJobsText = await kpiSection
        .locator("div")
        .filter({ hasText: "Active Job Listings" })
        .locator("p")
        .first()
        .innerText();
      expect(Number.parseInt(updatedActiveJobsText.trim(), 10)).toBe(
        baseActiveJobs + 1
      );

      const updatedApplicantsText = await kpiSection
        .locator("div")
        .filter({ hasText: "Total Applicants" })
        .locator("p")
        .first()
        .innerText();
      expect(Number.parseInt(updatedApplicantsText.trim(), 10)).toBe(
        baseApplicants + 1
      );

      await expect(
        crmPage.getByRole("img", { name: "Applications trend chart" })
      ).toBeVisible();
      await expect(
        crmPage.getByText("Ananya Loop Candidate").first()
      ).toBeVisible();

      // Switch stage on Kanban Board (new -> shortlisted) and verify analytics update on reload
      const stageSelect = crmPage.getByLabel(
        "Move Ananya Loop Candidate to stage"
      );
      await stageSelect.selectOption("shortlisted");
      await crmPage.waitForTimeout(800);
      await crmPage.reload({ waitUntil: "networkidle" });

      const reviewText = await kpiSection
        .locator("div")
        .filter({ hasText: "Review Rate" })
        .first()
        .innerText();
      expect(reviewText).toContain(`${baseAwaiting} awaiting initial review`);

      // Check analytics date range tabs (7d & all) respond cleanly
      await crmPage.getByRole("link", { name: "Last 7 days" }).click();
      await expect(crmPage).toHaveURL(/range=7d/, { timeout: 15_000 });

      // 6. Verify Applicants Workspace Multi-filter (checkboxes), Multi-sort, Drawer, Note, and Secure Resume Download
      await crmPage.goto(
        `/admin/applicants?q=${encodeURIComponent(candidateEmail)}`
      );
      await crmPage.getByRole("button", { name: "Filter by Statuses" }).click();
      const statusGroup = crmPage.getByRole("group", {
        name: "Statuses options",
      });
      await statusGroup.getByText("shortlisted").click();
      await statusGroup.getByText("new").click();
      await crmPage.keyboard.press("Escape");
      await expect(
        crmPage.getByRole("button", { name: /status: shortlisted/i })
      ).toBeVisible();

      await crmPage.getByLabel("Add sort criterion").selectOption("domain");
      await expect(crmPage.getByText(/Reset sort/i)).toBeVisible();

      await crmPage
        .getByRole("button", { name: "Ananya Loop Candidate", exact: true })
        .click();
      const drawer = crmPage.getByRole("dialog", { name: "Applicant details" });
      await expect(drawer).toBeVisible();

      await drawer
        .getByPlaceholder(/add interview feedback/i)
        .fill("Verified strong full-stack skills.");
      await drawer.getByRole("button", { name: /add note/i }).click();
      await expect(
        drawer.getByText("Verified strong full-stack skills.")
      ).toBeVisible({ timeout: 10_000 });

      const downloadRes = await crmContext.request.get(
        `/api/admin/resumes/${createdAppId}`
      );
      expect(downloadRes.status()).toBe(200);
      expect(downloadRes.headers()["content-type"]).toBe("application/pdf");
      expect(downloadRes.headers()["content-disposition"]).toContain(
        "attachment"
      );
      expect(downloadRes.headers()["x-content-type-options"]).toBe("nosniff");

      // 6b. Move to Trash -> verify hidden from Active -> Restore from Trash
      await drawer.getByRole("button", { name: "Move to Trash" }).click();
      await expect(drawer).toBeHidden({ timeout: 10_000 });
      await expect(
        crmPage.getByRole("button", {
          name: "Ananya Loop Candidate",
          exact: true,
        })
      ).toHaveCount(0);

      await crmPage.getByRole("link", { name: /Trash \(/ }).click();
      await expect(
        crmPage.getByRole("button", {
          name: "Ananya Loop Candidate",
          exact: true,
        })
      ).toBeVisible({ timeout: 15_000 });
      await crmPage.getByRole("button", { name: "Restore" }).first().click();
      await expect(
        crmPage.getByRole("button", {
          name: "Ananya Loop Candidate",
          exact: true,
        })
      ).toHaveCount(0);

      // 7. Close the job in CRM -> verify Website /apply blocks further submissions
      await crmPage.goto(`/admin/jobs?q=${encodeURIComponent(jobTitle)}`);
      await crmPage.getByRole("button", { name: "Filter by Statuses" }).click();
      await crmPage
        .getByRole("group", { name: "Statuses options" })
        .getByText("published")
        .click();
      await crmPage.keyboard.press("Escape");
      const row = crmPage.locator("tr", { hasText: jobTitle });
      await row.getByRole("button", { name: "Close" }).click();
      await crmPage.getByRole("button", { name: "Reset filters" }).click();
      await expect(row.getByText("closed")).toBeVisible({ timeout: 15_000 });

      const closedDetailRes = await webPage.goto(`/jobs/${jobSlug}`);
      expect(closedDetailRes?.status()).toBe(404);
    } finally {
      await crmContext.close();
      await webContext.close();
    }
  });
});
