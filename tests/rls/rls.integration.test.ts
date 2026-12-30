import path from "node:path";
import crypto from "node:crypto";
import dotenv from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../../src/lib/supabase/database.types";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

function createRoleClient(accessToken?: string): SupabaseClient<Database> {
  if (!supabaseUrl || !anonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set in .env.local to run RLS integration tests."
    );
  }
  return createClient<Database>(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: accessToken
      ? { headers: { Authorization: `Bearer ${accessToken}` } }
      : undefined,
  });
}

describe("Phase 1 Live Supabase RLS Integration Tests", () => {
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY in .env.local."
    );
  }

  const adminService = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const runId = crypto.randomUUID().slice(0, 8);
  const password = `TestPass!${runId}99`;

  let candAId = "";
  let candBId = "";
  let recruiterUserId = "";
  let recruiterStaffId = "";
  let adminUserId = "";
  let adminStaffId = "";
  let domainId = "";
  let publishedJobId = "";
  let draftJobId = "";
  let appAId = "";
  let auditLogId = "";
  let candAResumePath = "";

  let anonClient: SupabaseClient<Database>;
  let candAClient: SupabaseClient<Database>;
  let candBClient: SupabaseClient<Database>;
  let recruiterClient: SupabaseClient<Database>;
  let adminClient: SupabaseClient<Database>;

  async function createAndSignInUser(label: string) {
    const email = `rls-${label}-${runId}@example.com`;
    const { data: created, error: createErr } =
      await adminService.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
    if (createErr || !created.user) {
      throw new Error(`Failed creating user ${label}: ${createErr?.message}`);
    }

    const client = createRoleClient();
    const { data: signInData, error: signInErr } =
      await client.auth.signInWithPassword({
        email,
        password,
      });
    if (signInErr || !signInData.session) {
      throw new Error(`Failed signing in ${label}: ${signInErr?.message}`);
    }

    return {
      userId: created.user.id,
      email,
      client: createRoleClient(signInData.session.access_token),
    };
  }

  beforeAll(async () => {
    anonClient = createRoleClient();

    const candA = await createAndSignInUser("cand-a");
    candAId = candA.userId;
    candAClient = candA.client;

    const candB = await createAndSignInUser("cand-b");
    candBId = candB.userId;
    candBClient = candB.client;

    const recruiter = await createAndSignInUser("recruiter");
    recruiterUserId = recruiter.userId;
    recruiterClient = recruiter.client;

    const admin = await createAndSignInUser("admin");
    adminUserId = admin.userId;
    adminClient = admin.client;

    const { data: recStaff, error: recStaffErr } = await adminService
      .from("staff")
      .insert({ user_id: recruiterUserId, role: "recruiter", is_active: true })
      .select("id")
      .single();
    if (recStaffErr || !recStaff) {
      throw new Error(
        `Failed creating recruiter staff row: ${recStaffErr?.message}`
      );
    }
    recruiterStaffId = recStaff.id;

    const { data: admStaff, error: admStaffErr } = await adminService
      .from("staff")
      .insert({ user_id: adminUserId, role: "admin", is_active: true })
      .select("id")
      .single();
    if (admStaffErr || !admStaff) {
      throw new Error(
        `Failed creating admin staff row: ${admStaffErr?.message}`
      );
    }
    adminStaffId = admStaff.id;

    const { data: domainRow, error: domErr } = await adminService
      .from("domains")
      .insert({
        name: `RLS Domain ${runId}`,
        slug: `rls-domain-${runId}`,
        is_active: true,
      })
      .select("id")
      .single();
    if (domErr || !domainRow) {
      throw new Error(`Failed creating domain: ${domErr?.message}`);
    }
    domainId = domainRow.id;

    const { data: pubJob, error: pubJobErr } = await adminService
      .from("jobs")
      .insert({
        title: `Published RLS Job ${runId}`,
        slug: `published-rls-job-${runId}`,
        domain_id: domainId,
        location: "Bengaluru",
        work_mode: "hybrid",
        job_type: "full_time",
        jd_html: "<p>Published test job</p>",
        status: "published",
        created_by: adminStaffId,
        published_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (pubJobErr || !pubJob) {
      throw new Error(`Failed creating published job: ${pubJobErr?.message}`);
    }
    publishedJobId = pubJob.id;

    const { data: drfJob, error: drfJobErr } = await adminService
      .from("jobs")
      .insert({
        title: `Draft RLS Job ${runId}`,
        slug: `draft-rls-job-${runId}`,
        domain_id: domainId,
        location: "Kochi",
        work_mode: "onsite",
        job_type: "full_time",
        jd_html: "<p>Draft test job</p>",
        status: "draft",
        created_by: recruiterStaffId,
      })
      .select("id")
      .single();
    if (drfJobErr || !drfJob) {
      throw new Error(`Failed creating draft job: ${drfJobErr?.message}`);
    }
    draftJobId = drfJob.id;

    await adminService.from("profiles").insert([
      {
        id: candAId,
        full_name: "Candidate Alpha",
        email: candA.email,
        phone: "+919876543210",
        experience_years: 3,
        qualification: "B.Tech",
      },
      {
        id: candBId,
        full_name: "Candidate Beta",
        email: candB.email,
        phone: "+919876543211",
        experience_years: 2,
        qualification: "MCA",
      },
    ]);

    candAResumePath = `${candAId}/resume-${runId}.pdf`;
    const minimalPdf = Buffer.from(
      "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"
    );
    const { error: uploadErr } = await adminService.storage
      .from("resumes")
      .upload(candAResumePath, minimalPdf, {
        contentType: "application/pdf",
        upsert: true,
      });
    if (uploadErr) {
      throw new Error(`Failed uploading test resume: ${uploadErr.message}`);
    }

    const { data: appRow, error: appErr } = await adminService
      .from("applications")
      .insert({
        job_id: publishedJobId,
        user_id: candAId,
        full_name: "Candidate Alpha",
        phone: "+919876543210",
        email: candA.email,
        domain_id: domainId,
        experience_years: 3,
        qualification: "B.Tech",
        resume_path: candAResumePath,
        status: "new",
        consent_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (appErr || !appRow) {
      throw new Error(`Failed creating test application: ${appErr?.message}`);
    }
    appAId = appRow.id;

    const { data: auditRow, error: auditErr } = await adminService
      .from("audit_log")
      .insert({
        actor_id: adminUserId,
        action: "rls_test_event",
        entity: "applications",
        entity_id: appAId,
        metadata: { runId },
      })
      .select("id")
      .single();
    if (auditErr || !auditRow) {
      throw new Error(`Failed creating test audit row: ${auditErr?.message}`);
    }
    auditLogId = auditRow.id;
  });

  afterAll(async () => {
    if (candAResumePath) {
      await adminService.storage.from("resumes").remove([candAResumePath]);
    }
    if (appAId) {
      await adminService
        .from("application_notes")
        .delete()
        .eq("application_id", appAId);
      await adminService.from("applications").delete().eq("id", appAId);
    }
    if (publishedJobId) {
      await adminService.from("jobs").delete().eq("id", publishedJobId);
    }
    if (draftJobId) {
      await adminService.from("jobs").delete().eq("id", draftJobId);
    }
    if (domainId) {
      await adminService.from("domains").delete().eq("id", domainId);
    }
    if (recruiterStaffId) {
      await adminService.from("staff").delete().eq("id", recruiterStaffId);
    }
    if (adminStaffId) {
      await adminService.from("staff").delete().eq("id", adminStaffId);
    }
    for (const uid of [candAId, candBId, recruiterUserId, adminUserId]) {
      if (uid) {
        await adminService.auth.admin.deleteUser(uid);
      }
    }
  });

  it("blocks anon from reading applications, staff, profiles, and audit_log", async () => {
    const [apps, staff, profiles, audit] = await Promise.all([
      anonClient.from("applications").select("*"),
      anonClient.from("staff").select("*"),
      anonClient.from("profiles").select("*"),
      anonClient.from("audit_log").select("*"),
    ]);

    expect(apps.data ?? []).toHaveLength(0);
    expect(staff.data ?? []).toHaveLength(0);
    expect(profiles.data ?? []).toHaveLength(0);
    expect(audit.data ?? []).toHaveLength(0);
  });

  it("allows anon to read only published non-expired jobs and blocks drafts", async () => {
    const { data: visiblePub } = await anonClient
      .from("jobs")
      .select("id")
      .eq("id", publishedJobId);
    const { data: hiddenDraft } = await anonClient
      .from("jobs")
      .select("id")
      .eq("id", draftJobId);

    expect(visiblePub).toHaveLength(1);
    expect(hiddenDraft ?? []).toHaveLength(0);
  });

  it("isolates candidate A and candidate B profiles, applications, and resumes", async () => {
    const { data: aOwnProfile } = await candAClient
      .from("profiles")
      .select("id")
      .eq("id", candAId);
    expect(aOwnProfile).toHaveLength(1);

    const { data: bReadsAProfile } = await candBClient
      .from("profiles")
      .select("id")
      .eq("id", candAId);
    expect(bReadsAProfile ?? []).toHaveLength(0);

    const { data: bReadsAApp } = await candBClient
      .from("applications")
      .select("id")
      .eq("id", appAId);
    expect(bReadsAApp ?? []).toHaveLength(0);

    const { data: bDownloadsAResume, error: bResumeErr } =
      await candBClient.storage.from("resumes").download(candAResumePath);
    expect(bDownloadsAResume).toBeNull();
    expect(bResumeErr).not.toBeNull();
  });

  it("blocks direct application inserts by anon or authenticated candidates", async () => {
    const { error } = await candAClient.from("applications").insert({
      job_id: publishedJobId,
      user_id: candAId,
      full_name: "Direct Bypass Attempt",
      phone: "+919876543210",
      email: `bypass-${runId}@example.com`,
      domain_id: domainId,
      experience_years: 1,
      qualification: "B.Tech",
      resume_path: candAResumePath,
      consent_at: new Date().toISOString(),
    });
    expect(error).not.toBeNull();
  });

  it("allows recruiter to read/update applications but denies audit_log and staff management", async () => {
    const { data: apps, error: appsErr } = await recruiterClient
      .from("applications")
      .select("id, status")
      .eq("id", appAId);
    expect(appsErr).toBeNull();
    expect(apps).toHaveLength(1);

    const { error: updateErr } = await recruiterClient
      .from("applications")
      .update({ status: "reviewed" })
      .eq("id", appAId);
    expect(updateErr).toBeNull();

    const { data: auditRows } = await recruiterClient
      .from("audit_log")
      .select("id")
      .eq("id", auditLogId);
    expect(auditRows ?? []).toHaveLength(0);

    const { error: staffInsertErr } = await recruiterClient
      .from("staff")
      .insert({ user_id: candBId, role: "recruiter", is_active: true });
    expect(staffInsertErr).not.toBeNull();
  });

  it("allows admin to read audit_log while keeping audit_log append-only", async () => {
    const { data: auditRows, error: readErr } = await adminClient
      .from("audit_log")
      .select("id")
      .eq("id", auditLogId);
    expect(readErr).toBeNull();
    expect(auditRows).toHaveLength(1);

    const { data: deletedRows } = await adminClient
      .from("audit_log")
      .delete()
      .eq("id", auditLogId)
      .select("id");
    expect(deletedRows ?? []).toHaveLength(0);

    const { error: serviceDeleteErr } = await adminService
      .from("audit_log")
      .delete()
      .eq("id", auditLogId);
    expect(serviceDeleteErr).not.toBeNull();
  });

  it("denies public unauthenticated URL access to private resumes bucket", async () => {
    const publicUrl = `${supabaseUrl}/storage/v1/object/public/resumes/${candAResumePath}`;
    const res = await fetch(publicUrl);
    expect(res.ok).toBe(false);
    expect([400, 401, 403, 404]).toContain(res.status);
  });

  it("isolates push_subscriptions per user and blocks anon access", async () => {
    const endpoint = `https://push.example.com/sub-${runId}`;
    const { error: insertErr } = await candAClient
      .from("push_subscriptions")
      .insert({
        user_id: candAId,
        endpoint,
        p256dh:
          "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
        auth: "tBHItJI5svbpez7KI4CCXg",
      });
    expect(insertErr).toBeNull();

    const { data: anonRead } = await anonClient
      .from("push_subscriptions")
      .select("id")
      .eq("endpoint", endpoint);
    expect(anonRead ?? []).toHaveLength(0);

    const { data: bRead } = await candBClient
      .from("push_subscriptions")
      .select("id")
      .eq("endpoint", endpoint);
    expect(bRead ?? []).toHaveLength(0);

    await candAClient
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", endpoint);
  });
});
