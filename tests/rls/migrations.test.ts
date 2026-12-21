import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const rootDir = process.cwd();
const schemaSql = fs.readFileSync(
  path.join(rootDir, "supabase/migrations/202612210001_initial_schema.sql"),
  "utf8"
);
const rlsSql = fs.readFileSync(
  path.join(rootDir, "supabase/migrations/202612210002_rls_and_helpers.sql"),
  "utf8"
);
const storageSql = fs.readFileSync(
  path.join(rootDir, "supabase/migrations/202612210003_storage_resumes.sql"),
  "utf8"
);
const adminClientSource = fs.readFileSync(
  path.join(rootDir, "src/lib/supabase/admin.ts"),
  "utf8"
);

describe("Phase 1 SQL migration & security invariants", () => {
  const tables = [
    "domains",
    "staff",
    "profiles",
    "jobs",
    "applications",
    "application_notes",
    "audit_log",
  ];

  it("enables RLS on every application table", () => {
    for (const table of tables) {
      expect(rlsSql).toMatch(
        new RegExp(
          `ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`,
          "i"
        )
      );
    }
  });

  it("defines is_staff() and staff_role() as SECURITY DEFINER with pinned search_path", () => {
    expect(rlsSql).toMatch(/CREATE OR REPLACE FUNCTION public\.is_staff\(\)/i);
    expect(rlsSql).toMatch(
      /CREATE OR REPLACE FUNCTION public\.staff_role\(\)/i
    );
    const securityDefinerMatches = rlsSql.match(/SECURITY DEFINER/gi) ?? [];
    const searchPathMatches = rlsSql.match(/SET search_path = public/gi) ?? [];
    expect(securityDefinerMatches.length).toBeGreaterThanOrEqual(2);
    expect(searchPathMatches.length).toBeGreaterThanOrEqual(2);
  });

  it("enforces duplicate guard and no direct client INSERT policy on applications", () => {
    expect(schemaSql).toMatch(
      /CREATE UNIQUE INDEX IF NOT EXISTS uidx_applications_job_lower_email\s+ON public\.applications \(job_id, lower\(email\)\);/i
    );
    expect(rlsSql).not.toMatch(/ON public\.applications\s+FOR INSERT/i);
  });

  it("keeps audit_log strictly append-only and admin-only readable", () => {
    expect(schemaSql).toMatch(/CREATE TRIGGER trg_audit_log_immutable/i);
    expect(rlsSql).toMatch(
      /CREATE POLICY audit_log_admin_read\s+ON public\.audit_log\s+FOR SELECT\s+TO authenticated\s+USING \(public\.staff_role\(\) IN \('admin', 'super_admin'\)\);/i
    );
    expect(rlsSql).not.toMatch(
      /ON public\.audit_log\s+FOR (INSERT|UPDATE|DELETE)/i
    );
  });

  it("configures resumes bucket as private with 5 MB limit and allowed resume MIME types", () => {
    expect(storageSql).toMatch(/'resumes'/);
    expect(storageSql).toMatch(/5242880/);
    expect(storageSql).toMatch(/public = false/i);
    expect(storageSql).toMatch(/application\/pdf/);
    expect(storageSql).toMatch(/application\/msword/);
    expect(storageSql).toMatch(/wordprocessingml\.document/);
  });

  it("keeps SUPABASE_SERVICE_ROLE_KEY isolated to server-only admin helper", () => {
    expect(adminClientSource).toContain('import "server-only"');
    expect(adminClientSource).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(adminClientSource).not.toContain(
      "NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY"
    );
  });
});
