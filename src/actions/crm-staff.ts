"use server";

import { revalidatePath } from "next/cache";
import {
  hasCustomMailTransport,
  sendStaffInviteEmail,
} from "@/lib/email/mailer";
import { getServerEnv } from "@/lib/env";
import { requireActiveStaff } from "@/lib/auth/staff";
import { recordAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, resolveRequestBaseUrl } from "@/lib/security/origin";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { inviteStaffSchema, updateStaffSchema } from "@/lib/validation/crm";

export async function inviteStaffAction(input: unknown): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const actor = await requireActiveStaff({ minRole: "admin" });
  const parsed = inviteStaffSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid invite input.",
    };
  }

  if (parsed.data.role === "super_admin" && actor.role !== "super_admin") {
    return {
      ok: false,
      message: "Only a super_admin can invite another super_admin.",
    };
  }

  const admin = createSupabaseAdminClient();
  const baseUrl = await resolveRequestBaseUrl();
  const redirectTo = `${baseUrl}/auth/callback?next=/reset-password`;

  // Check if auth user already exists or invite via email
  let userId: string | null = null;
  const { data: usersList } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  const existingUser = usersList?.users.find(
    (u) => u.email?.toLowerCase() === parsed.data.email
  );

  if (existingUser) {
    userId = existingUser.id;
  } else if (
    hasCustomMailTransport() &&
    getServerEnv().SUPABASE_SERVICE_ROLE_KEY
  ) {
    const { data: linkData, error: linkErr } =
      await admin.auth.admin.generateLink({
        type: "invite",
        email: parsed.data.email,
        options: { redirectTo },
      });
    if (linkErr || !linkData?.user) {
      return { ok: false, message: "Could not create staff invite." };
    }
    userId = linkData.user.id;
    if (linkData.properties?.hashed_token) {
      const inviteUrl = `${baseUrl}/auth/callback?token_hash=${encodeURIComponent(
        linkData.properties.hashed_token
      )}&type=invite&next=/reset-password`;
      await sendStaffInviteEmail({
        to: parsed.data.email,
        role: parsed.data.role,
        inviteUrl,
      });
    }
  } else {
    const { data: invited, error: inviteErr } =
      await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
        redirectTo,
      });

    if (inviteErr || !invited.user) {
      return { ok: false, message: "Could not send staff invite." };
    }
    userId = invited.user.id;
  }

  const { data: staffRow, error: staffErr } = await admin
    .from("staff")
    .upsert(
      {
        user_id: userId,
        role: parsed.data.role,
        is_active: true,
      },
      { onConflict: "user_id" }
    )
    .select("id")
    .single();

  if (staffErr || !staffRow) {
    return { ok: false, message: "Failed to create staff membership." };
  }

  await recordAuditLog({
    actorId: actor.userId,
    action: "staff_invited",
    entity: "staff",
    entityId: staffRow.id,
    metadata: { role: parsed.data.role },
  });

  revalidatePath("/admin/staff");
  return { ok: true, message: "Staff invite processed." };
}

export async function updateStaffMemberAction(input: unknown): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const actor = await requireActiveStaff({ minRole: "admin" });
  const parsed = updateStaffSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid staff update." };
  }

  const { staffId, role, isActive } = parsed.data;
  if (staffId === actor.staffId && (!isActive || role !== actor.role)) {
    return {
      ok: false,
      message: "You cannot deactivate or demote your own active session.",
    };
  }

  if (role === "super_admin" && actor.role !== "super_admin") {
    return {
      ok: false,
      message: "Only a super_admin can grant super_admin role.",
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: target } = await admin
    .from("staff")
    .select("id, role, is_active")
    .eq("id", staffId)
    .maybeSingle();

  if (!target) {
    return { ok: false, message: "Staff member not found." };
  }

  if (target.role === "super_admin" && actor.role !== "super_admin") {
    return {
      ok: false,
      message: "Only a super_admin can modify a super_admin account.",
    };
  }

  const { error } = await admin
    .from("staff")
    .update({ role, is_active: isActive })
    .eq("id", staffId);

  if (error) {
    return { ok: false, message: "Failed to update staff member." };
  }

  await recordAuditLog({
    actorId: actor.userId,
    action: "staff_updated",
    entity: "staff",
    entityId: staffId,
    metadata: {
      from_role: target.role,
      to_role: role,
      is_active: isActive,
    },
  });

  revalidatePath("/admin/staff");
  return { ok: true, message: "Staff account updated." };
}
