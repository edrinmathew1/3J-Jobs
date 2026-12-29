import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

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

  test("syncs newly published job from DB to public jobs/detail/apply routes and stores submitted application for CRM", async ({
    page,
  }) => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    test.skip(
      !supabaseUrl || !serviceKey,
      "Supabase admin credentials required for live CRM-website integration check"
    );

    const admin = createClient(supabaseUrl!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const [{ data: dom }, { data: staff }] = await Promise.all([
      admin
        .from("domains")
        .select("id")
        .eq("is_active", true)
        .limit(1)
        .single(),
      admin.from("staff").select("id").limit(1).single(),
    ]);
    expect(dom?.id).toBeTruthy();

    const slug = `e2e-crm-sync-${Date.now()}`;
    const title = `E2E Synced Architect ${Date.now()}`;
    const guestEmail = `e2e-sync-${Date.now()}@example.com`;

    const { data: createdJob, error: jobErr } = await admin
      .from("jobs")
      .insert({
        title,
        slug,
        domain_id: dom!.id,
        location: "Bengaluru, India",
        work_mode: "hybrid",
        job_type: "full_time",
        experience_min: 3,
        experience_max: 7,
        show_salary: false,
        openings: 1,
        jd_html: "<p>End-to-end CRM to website sync verification.</p>",
        requirements: "Next.js and Supabase",
        status: "published",
        created_by: staff?.id ?? null,
        published_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    expect(jobErr).toBeNull();
    expect(createdJob?.id).toBeTruthy();

    try {
      const listRes = await page.goto(`/jobs?q=${encodeURIComponent(title)}`, {
        waitUntil: "networkidle",
      });
      expect(listRes?.status()).toBe(200);
      await expect(page.getByText(title).first()).toBeVisible();

      const detailRes = await page.goto(`/jobs/${slug}`);
      expect(detailRes?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        title
      );

      await page.goto(`/jobs/${slug}/apply`);
      await page.getByLabel(/full name/i).fill("E2E Sync Candidate");
      await page.getByLabel(/phone number/i).fill("+91 98765 43210");
      await page.getByLabel(/email address/i).fill(guestEmail);
      const domainSelect = page.getByLabel(/domain \*/i);
      if ((await domainSelect.inputValue()) === "") {
        await domainSelect.selectOption({ index: 1 });
      }
      await page.getByLabel(/years of experience/i).fill("4");
      await page.getByLabel(/highest qualification/i).fill("B.Tech CS");
      await page.locator("#apply-resume-file").setInputFiles({
        name: "sync-cv.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from(
          "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n"
        ),
      });
      await expect(page.getByText(/sync-cv\.pdf/i).first()).toBeVisible({
        timeout: 15_000,
      });
      await page
        .getByRole("checkbox", { name: /consent to 3j infotech/i })
        .check();
      await page.getByRole("button", { name: /submit application/i }).click();
      await expect(page.getByText(/application submitted/i)).toBeVisible({
        timeout: 20_000,
      });

      const { data: crmJoinedApp } = await admin
        .from("applications")
        .select("id, status, resume_path, job:jobs(slug)")
        .eq("job_id", createdJob!.id)
        .eq("email", guestEmail)
        .maybeSingle();

      expect(crmJoinedApp?.id).toBeTruthy();
      expect(crmJoinedApp?.status).toBe("new");
      if (crmJoinedApp?.resume_path) {
        await admin.storage.from("resumes").remove([crmJoinedApp.resume_path]);
      }
    } finally {
      await admin.from("applications").delete().eq("job_id", createdJob!.id);
      await admin.from("jobs").delete().eq("id", createdJob!.id);
    }
  });
});
