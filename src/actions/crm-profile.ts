"use server";

import { revalidatePath } from "next/cache";
import { requireActiveStaff } from "@/lib/auth/staff";
import { recordAuditLog } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  staffPasswordChangeSchema,
  staffProfileUpdateSchema,
} from "@/lib/validation/crm";

export interface ProfileActionResult {
  ok: boolean;
  message?: string;
}

export interface TotpEnrollmentPayload {
  ok: boolean;
  message?: string;
  factorId?: string;
  qrCode?: string;
  secret?: string;
}

export async function updateStaffProfileAction(
  input: unknown
): Promise<ProfileActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  const parsed = staffProfileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid display name.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({
    data: { full_name: parsed.data.fullName },
  });

  if (error) {
    return { ok: false, message: "Could not update profile name." };
  }

  await recordAuditLog({
    actorId: staff.userId,
    action: "staff_profile_updated",
    entity: "staff",
    entityId: staff.staffId,
    metadata: { fullNameLength: parsed.data.fullName.length },
  });

  revalidatePath("/admin", "layout");
  revalidatePath("/admin/profile");
  return { ok: true, message: "Profile display name updated." };
}

export async function changeStaffPasswordAction(
  input: unknown
): Promise<ProfileActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  const parsed = staffPasswordChangeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid password input.",
    };
  }

  const supabase = await createSupabaseServerClient();

  // Verify the current password first before changing credentials.
  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email: staff.email,
    password: parsed.data.currentPassword,
  });

  if (verifyErr) {
    return { ok: false, message: "Current password is incorrect." };
  }

  const { error: updateErr } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (updateErr) {
    return {
      ok: false,
      message: updateErr.message || "Could not update password.",
    };
  }

  await recordAuditLog({
    actorId: staff.userId,
    action: "staff_password_changed",
    entity: "staff",
    entityId: staff.staffId,
  });

  revalidatePath("/admin/profile");
  return { ok: true, message: "Password updated successfully." };
}

export async function enrollStaffTotpAction(
  friendlyName?: string
): Promise<TotpEnrollmentPayload> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  await requireActiveStaff({ allowAal1ForMfaSetup: true });
  const supabase = await createSupabaseServerClient();

  const label =
    typeof friendlyName === "string" && friendlyName.trim().length > 0
      ? `${friendlyName.trim()} (${Date.now().toString().slice(-4)})`
      : `3J Infotech Authenticator (${Date.now().toString().slice(-4)})`;

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: label,
  });

  if (error || !data) {
    return { ok: false, message: "Unable to start authenticator setup." };
  }

  return {
    ok: true,
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
  };
}

export async function verifyStaffTotpAction(input: {
  factorId: string;
  code: string;
}): Promise<ProfileActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff({ allowAal1ForMfaSetup: true });
  const cleanCode = input.code.trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, message: "Enter the 6-digit authenticator code." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: input.factorId,
    code: cleanCode,
  });

  if (error) {
    return { ok: false, message: "Invalid verification code. Please retry." };
  }

  await recordAuditLog({
    actorId: staff.userId,
    action: "staff_mfa_enrolled",
    entity: "staff",
    entityId: staff.staffId,
  });

  revalidatePath("/admin/profile");
  return { ok: true, message: "Authenticator factor verified and active." };
}

export async function unenrollStaffTotpAction(
  factorId: string
): Promise<ProfileActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  const supabase = await createSupabaseServerClient();

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verifiedTotp = (factors?.totp ?? []).filter(
    (f) => f.status === "verified"
  );

  const isMandatoryRole =
    staff.role === "admin" || staff.role === "super_admin";
  if (
    isMandatoryRole &&
    verifiedTotp.length <= 1 &&
    verifiedTotp.some((f) => f.id === factorId)
  ) {
    return {
      ok: false,
      message:
        "Admin and Super Admin accounts must keep at least one verified TOTP factor active.",
    };
  }

  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) {
    return { ok: false, message: "Unable to remove authenticator factor." };
  }

  await recordAuditLog({
    actorId: staff.userId,
    action: "staff_mfa_unenrolled",
    entity: "staff",
    entityId: staff.staffId,
  });

  revalidatePath("/admin/profile");
  return { ok: true, message: "Authenticator factor removed." };
}
