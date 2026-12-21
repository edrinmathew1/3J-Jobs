import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Audit Log",
};

export const dynamic = "force-dynamic";

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireActiveStaff({ minRole: "admin" });
  const params = await searchParams;
  const actionFilter =
    typeof params.action === "string" ? params.action.trim() : "";
  const entityFilter =
    typeof params.entity === "string" ? params.entity.trim() : "";

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("audit_log")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (actionFilter) {
    query = query.ilike("action", `%${actionFilter}%`);
  }
  if (entityFilter) {
    query = query.eq("entity", entityFilter);
  }

  const { data: logs } = await query;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Audit Log</h1>
        <p className="text-muted-foreground text-sm">
          Immutable append-only record of staff logins, job changes, applicant
          updates, resume views, CSV exports, and role changes.
        </p>
      </div>

      <form
        method="GET"
        action="/admin/audit"
        className="border-border bg-card flex flex-wrap items-center gap-3 rounded-xl border p-3"
      >
        <input
          type="search"
          name="action"
          defaultValue={actionFilter}
          placeholder="Filter by action (e.g. resume_viewed, job_created)"
          className="border-input bg-background h-10 min-w-[220px] flex-1 rounded-md border px-3 text-sm"
        />
        <select
          name="entity"
          defaultValue={entityFilter}
          aria-label="Filter by entity"
          className="border-input bg-background h-10 rounded-md border px-3 text-sm"
        >
          <option value="">All entities</option>
          <option value="staff">staff</option>
          <option value="jobs">jobs</option>
          <option value="applications">applications</option>
          <option value="application_notes">application_notes</option>
          <option value="domains">domains</option>
          <option value="profiles">profiles</option>
        </select>
        <Button type="submit" variant="secondary" size="sm">
          Filter
        </Button>
        <Link href="/admin/audit">
          <Button type="button" variant="ghost" size="sm">
            Reset
          </Button>
        </Link>
      </form>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-border bg-muted/40 text-muted-foreground border-b text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Actor / IP</th>
                  <th className="px-4 py-3">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {(logs ?? []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="text-muted-foreground px-4 py-8 text-center"
                    >
                      No audit events found.
                    </td>
                  </tr>
                ) : (
                  (logs ?? []).map((entry) => (
                    <tr key={entry.id}>
                      <td className="text-muted-foreground px-4 py-3 text-xs whitespace-nowrap">
                        {new Date(entry.created_at).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="font-mono text-xs">
                          {entry.action}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {entry.entity}
                        {entry.entity_id
                          ? `:${entry.entity_id.slice(0, 8)}`
                          : ""}
                      </td>
                      <td className="text-muted-foreground px-4 py-3 font-mono text-xs">
                        {entry.actor_id ? entry.actor_id.slice(0, 8) : "system"}
                        {entry.ip ? ` (${entry.ip})` : ""}
                      </td>
                      <td className="text-muted-foreground px-4 py-3 font-mono text-xs">
                        {JSON.stringify(entry.metadata)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
