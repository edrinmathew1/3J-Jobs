"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getPublicEnv } from "@/lib/env";
import { recordAuditLog, recordAuditLogDeferred } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/origin";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signInSchema } from "@/lib/validation/auth";

export interface AdminAuthResult {
  ok: boolean;
  message?: string;
  requiresTurnstile?: boolean;
  redirectTo?: string;
}

const ADMIN_FAIL_COOKIE = "3j_admin_login_fails";

export async function staffSignInAction(
  input: unknown
): Promise<AdminAuthResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please enter your staff email and password.",
    };
  }

  const ip = await getClientIp();
  const { email, password, turnstileToken } = parsed.data;

  const [ipLimit, acctLimit] = await Promise.all([
    checkRateLimit({
      key: `crm:signin:ip:${ip}`,
      limit: 15,
      windowSeconds: 900,
    }),
    checkRateLimit({
      key: `crm:signin:acct:${email}`,
      limit: 8,
      windowSeconds: 900,
    }),
  ]);

  if (!ipLimit.allowed || !acctLimit.allowed) {
    return {
      ok: false,
      requiresTurnstile: true,
      message: "Too many sign-in attempts. Please wait 15 minutes and retry.",
    };
  }

  const cookieStore = await cookies();
  const fails = Number(cookieStore.get(ADMIN_FAIL_COOKIE)?.value ?? "0");
  if (fails >= 2) {
    const turnstile = await verifyTurnstileToken({
      token: turnstileToken,
      remoteIp: ip,
      required: true,
    });
    if (!turnstile.success) {
      return {
        ok: false,
        requiresTurnstile: true,
        message: turnstile.error ?? "Please complete verification.",
      };
    }
  }

  const env = getPublicEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return {
      ok: false,
      message:
        "Server configuration error: Supabase environment variables are not set on this deployment.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    const nextFails = fails + 1;
    cookieStore.set(ADMIN_FAIL_COOKIE, String(nextFails), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 900,
      path: "/",
    });
    return {
      ok: false,
      requiresTurnstile: nextFails >= 2,
      message: "Invalid credentials.",
    };
  }

  const [{ data: staffRow }, { data: aal }] = await Promise.all([
    supabase
      .from("staff")
      .select("id, role, is_active")
      .eq("user_id", data.user.id)
      .maybeSingle(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  if (!staffRow || !staffRow.is_active) {
    await supabase.auth.signOut();
    return {
      ok: false,
      message: "Invalid credentials or inactive staff account.",
    };
  }

  cookieStore.delete(ADMIN_FAIL_COOKIE);

  recordAuditLogDeferred({
    actorId: data.user.id,
    action: "staff_login",
    entity: "staff",
    entityId: staffRow.id,
    metadata: { role: staffRow.role },
  });

  const needsMfa =
    (staffRow.role === "admin" || staffRow.role === "super_admin") &&
    aal?.currentLevel !== "aal2";

  return {
    ok: true,
    redirectTo: needsMfa ? "/admin/2fa" : "/admin",
  };
}

export async function verifyTwoFactorCodeAction(
  factorId: string,
  code: string
): Promise<AdminAuthResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const cleanCode = code.trim();
  if (!/^\d{6}$/.test(cleanCode) || !factorId) {
    return { ok: false, message: "Enter a valid 6-digit authenticator code." };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, message: "Session expired. Please sign in again." };
  }

  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId,
    code: cleanCode,
  });

  if (error) {
    return {
      ok: false,
      message: "Invalid 6-digit code. Please check your authenticator app.",
    };
  }

  recordAuditLogDeferred({
    actorId: user.id,
    action: "staff_2fa_verified",
    entity: "staff",
    entityId: user.id,
  });

  return { ok: true, redirectTo: "/admin" };
}

export async function recordTwoFactorVerifiedAction(): Promise<void> {
  await assertSameOrigin();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await recordAuditLog({
    actorId: user.id,
    action: "staff_2fa_verified",
    entity: "staff",
    entityId: user.id,
  });
}

export async function staffSignOutAction(): Promise<void> {
  await assertSameOrigin();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    await recordAuditLog({
      actorId: user.id,
      action: "staff_logout",
      entity: "staff",
      entityId: user.id,
    });
  }

  await supabase.auth.signOut();
  redirect("/admin/login");
}
