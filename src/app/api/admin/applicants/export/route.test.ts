import { describe, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { GET } from "./route";

const audit = vi.hoisted(() => vi.fn());
const fetchRows = vi.hoisted(() => vi.fn());
vi.mock("@/lib/security/audit", () => ({ recordAuditLog: audit }));
vi.mock("@/lib/auth/staff", () => ({
  verifyActiveStaffApiRequest: async () => ({
    ok: true,
    staff: { userId: "staff" },
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () =>
    createClient("https://example.test", "anon", {
      global: { fetch: fetchRows },
      auth: { persistSession: false },
    }),
}));

function request(query: string) {
  return new NextRequest(
    "https://example.test/api/admin/applicants/export?" + query
  );
}
describe("applicant CSV", () => {
  it("streams beyond 5000 with the same filters and stable sort on each batch", async () => {
    const calls: URLSearchParams[] = [];
    fetchRows.mockImplementation(async (input: string) => {
      const sp = new URL(input).searchParams;
      calls.push(sp);
      const offset = Number(sp.get("offset"));
      const length = Math.min(5003 - offset, Number(sp.get("limit")));
      const data = Array.from({ length }, (_, i) => ({
        full_name: "=Name " + (offset + i),
        email: "private",
        status: "new",
      }));
      return new Response(JSON.stringify(data), {
        headers: {
          "content-range": offset + "-" + (offset + length - 1) + "/5003",
          "Content-Type": "application/json",
        },
      });
    });
    const response = await GET(
      request(
        "q=Tech&status=new,hired&expMin=3&from=2025-12-01&to=2026-11-02&fields=full_name,status&sort=job.asc"
      )
    );
    const lines = (await response.text()).trim().split("\r\n");
    expect(lines).toHaveLength(5004);
    expect(lines[0]).toBe('"Full Name","Pipeline Status"');
    expect(lines.at(-1)).toBe(`"'=Name 5002","new"`);
    expect(calls).toHaveLength(11);
    for (const sp of calls) {
      expect(sp.get("order")).toBe("job_sort.asc.nullslast,id.desc");
      expect(sp.get("status")).toBe("in.(new,hired)");
      expect(sp.get("deleted_at")).toBe("is.null");
      expect(sp.get("search_text")).toBe("imatch.***=Tech");
      expect(sp.get("experience_years")).toBe("gte.3");
      expect(sp.getAll("created_at")).toContain(
        "lte.2026-11-02T23:59:59.999999Z"
      );
    }
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({ row_count: 5003 }),
      })
    );
    const limited = await GET(request("limit=523&fields=status&view=trash"));
    expect((await limited.text()).trim().split("\r\n")).toHaveLength(524);
    expect(calls.at(-1)?.get("deleted_at")).toBe("not.is.null");
  });
  it("rejects invalid fields, row limits and IDs before querying", async () => {
    for (const params of [
      "fields=resume_path",
      "ids=invalid",
      "limit=0",
      "sort=other.desc",
    ]) {
      expect((await GET(request(params))).status).toBe(400);
    }
  });
});
