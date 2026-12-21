"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import {
  inviteStaffAction,
  updateStaffMemberAction,
} from "@/actions/crm-staff";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { StaffRole } from "@/lib/supabase/database.types";
import { STAFF_ROLES } from "@/lib/validation/crm";

export interface StaffDisplayRow {
  id: string;
  user_id: string;
  email: string;
  role: StaffRole;
  is_active: boolean;
  created_at: string;
}

interface StaffManagerProps {
  members: StaffDisplayRow[];
  currentStaffId: string;
  currentRole: StaffRole;
}

export function StaffManager({
  members,
  currentStaffId,
  currentRole,
}: StaffManagerProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("recruiter");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await inviteStaffAction({ email, role });
      if (!res.ok) {
        setError(res.message ?? "Could not invite staff.");
        return;
      }
      setEmail("");
      setFeedback(res.message ?? "Staff invited.");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate(
    staffId: string,
    nextRole: StaffRole,
    nextActive: boolean
  ) {
    const res = await updateStaffMemberAction({
      staffId,
      role: nextRole,
      isActive: nextActive,
    });
    if (!res.ok && res.message) {
      window.alert(res.message);
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Invite Staff Member (Invite-Only)</CardTitle>
        </CardHeader>
        <CardContent>
          {error && (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive mb-3 rounded-lg border px-3 py-2 text-sm"
            >
              {error}
            </div>
          )}
          {feedback && (
            <div
              role="status"
              className="border-primary/30 bg-secondary text-brand-navy dark:text-foreground mb-3 rounded-lg border px-3 py-2 text-sm"
            >
              {feedback}
            </div>
          )}

          <form onSubmit={handleInvite} className="grid gap-3 sm:grid-cols-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="recruiter@3jinfotechsolutions.com"
              aria-label="Staff work email"
              className="border-input bg-background h-10 rounded-md border px-3 text-sm"
            />
            <select
              aria-label="Staff role"
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
              className="border-input bg-background h-10 rounded-md border px-3 text-sm"
            >
              {STAFF_ROLES.filter(
                (r) => r !== "super_admin" || currentRole === "super_admin"
              ).map((r) => (
                <option key={r} value={r}>
                  {r.replace("_", " ")}
                </option>
              ))}
            </select>
            <Button type="submit" disabled={loading}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {loading ? "Inviting..." : "Send Invite"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-border bg-muted/40 text-muted-foreground border-b text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Staff Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {members.map((m) => {
                  const isSelf = m.id === currentStaffId;
                  return (
                    <tr key={m.id}>
                      <td className="px-4 py-3">
                        <span className="font-medium">{m.email}</span>
                        {isSelf && (
                          <Badge variant="outline" className="ml-2 text-[10px]">
                            You
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Role for ${m.email}`}
                          disabled={isSelf}
                          value={m.role}
                          onChange={(e) =>
                            void handleUpdate(
                              m.id,
                              e.target.value as StaffRole,
                              m.is_active
                            )
                          }
                          className="border-input bg-background h-8 rounded-md border px-2 text-xs"
                        >
                          {STAFF_ROLES.filter(
                            (r) =>
                              r !== "super_admin" ||
                              currentRole === "super_admin" ||
                              m.role === "super_admin"
                          ).map((r) => (
                            <option key={r} value={r}>
                              {r.replace("_", " ")}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={m.is_active ? "default" : "secondary"}>
                          {m.is_active ? "Active" : "Deactivated"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isSelf}
                          onClick={() =>
                            void handleUpdate(m.id, m.role, !m.is_active)
                          }
                        >
                          {m.is_active ? "Deactivate" : "Reactivate"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
