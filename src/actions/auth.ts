"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  hasCustomMailTransport,
  sendPasswordResetEmail,
} from "@/lib/email/mailer";
import { getPublicEnv, getServerEnv } from "@/lib/env";
import {
  ensureCandidateProfile,
  linkGuestApplicationsForVerifiedUser,
} from "@/lib/auth/session";
import {
  assertSameOrigin,
  getClientIp,
  sanitizeRedirectPath,
} from "@/lib/security/origin";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { redactEmail } from "@/lib/security/redact";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  normalizePhoneNumber,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/auth";

export interface AuthActionResult {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  requiresTurnstile?: boolean;
  redirectTo?: string;
}

const FAIL_COOKIE = "3j_login_fails";

export async function signInAction(
  input: unknown,
  nextPath?: string
): Promise<AuthActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please check your email and password.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const ip = await getClientIp();
  const { email, password, turnstileToken } = parsed.data;

  const [ipLimit, emailLimit] = await Promise.all([
    checkRateLimit({
      key: `auth:signin:ip:${ip}`,
      limit: 10,
      windowSeconds: 900,
    }),
    checkRateLimit({
      key: `auth:signin:acct:${email}`,
      limit: 5,
      windowSeconds: 900,
    }),
  ]);

  if (!ipLimit.allowed || !emailLimit.allowed) {
    return {
      ok: false,
      requiresTurnstile: true,
      message:
        "Too many sign-in attempts. Please wait a few minutes and try again.",
    };
  }

  const cookieStore = await cookies();
  const failCount = Number(cookieStore.get(FAIL_COOKIE)?.value ?? "0");
  if (failCount >= 2) {
    const turnstile = await verifyTurnstileToken({
      token: turnstileToken,
      remoteIp: ip,
      required: true,
    });
    if (!turnstile.success) {
      return {
        ok: false,
        requiresTurnstile: true,
        message: turnstile.error ?? "Please complete the verification check.",
      };
    }
  }

  const env = getPublicEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return {
      ok: false,
      message:
        "Server configuration error: Supabase environment variables are missing.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    const nextFails = failCount + 1;
    cookieStore.set(FAIL_COOKIE, String(nextFails), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 900,
      path: "/",
    });
    return {
      ok: false,
      requiresTurnstile: nextFails >= 2,
      // Generic error message (S7): never reveal whether the email exists.
      message: "Invalid email or password.",
    };
  }

  cookieStore.delete(FAIL_COOKIE);

  if (!data.user.email_confirmed_at) {
    return {
      ok: true,
      redirectTo: "/verify",
    };
  }

  await ensureCandidateProfile(data.user);
  if (data.user.email) {
    await linkGuestApplicationsForVerifiedUser(data.user.id, data.user.email);
  }

  return {
    ok: true,
    redirectTo: sanitizeRedirectPath(nextPath, "/"),
  };
}

export async function signUpAction(input: unknown): Promise<AuthActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const ip = await getClientIp();
  const {
    fullName,
    phone,
    email,
    password,
    domainId,
    expectedSalary,
    salaryCurrency,
    salaryPeriod,
    experienceYears,
    qualification,
    turnstileToken,
  } = parsed.data;

  const [ipLimit, emailLimit] = await Promise.all([
    checkRateLimit({
      key: `auth:signup:ip:${ip}`,
      limit: 5,
      windowSeconds: 900,
    }),
    checkRateLimit({
      key: `auth:signup:acct:${email}`,
      limit: 3,
      windowSeconds: 900,
    }),
  ]);

  if (!ipLimit.allowed || !emailLimit.allowed) {
    return {
      ok: false,
      message: "Too many sign-up attempts. Please try again later.",
    };
  }

  const turnstile = await verifyTurnstileToken({
    token: turnstileToken,
    remoteIp: ip,
    required: true,
  });
  if (!turnstile.success) {
    return {
      ok: false,
      requiresTurnstile: true,
      message: turnstile.error ?? "Please complete the verification check.",
    };
  }

  const env = getPublicEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return {
      ok: false,
      message:
        "Server configuration error: Supabase environment variables are missing.",
    };
  }
  const normalizedPhone = normalizePhoneNumber(phone);
  const consentAt = new Date().toISOString();
  const callbackUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/auth/callback?verified=1&next=/`;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: callbackUrl,
      data: {
        full_name: fullName,
        phone: normalizedPhone,
        domain_id: domainId || null,
        expected_salary: expectedSalary,
        salary_currency: salaryCurrency,
        salary_period: salaryPeriod,
        experience_years: experienceYears,
        qualification,
        consent_at: consentAt,
      },
    },
  });

  if (error) {
    console.warn("Sign-up failed for candidate:", redactEmail(email));
    return {
      ok: false,
      message:
        "Unable to complete registration. If you already have an account, please sign in or reset your password.",
    };
  }

  // Supabase returns a user with an empty identities array when the email is
  // already registered (to avoid leaking accounts via error codes).
  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    return {
      ok: false,
      fieldErrors: {
        email: ["An account with this email address already exists."],
      },
      message:
        "An account with this email address already exists. Please sign in or reset your password.",
    };
  }

  if (data.user && data.user.email_confirmed_at) {
    await ensureCandidateProfile(data.user);
    if (data.user.email) {
      await linkGuestApplicationsForVerifiedUser(data.user.id, data.user.email);
    }
    return { ok: true, redirectTo: "/account" };
  }

  return {
    ok: true,
    redirectTo: `/verify?email=${encodeURIComponent(email)}`,
  };
}

export async function forgotPasswordAction(
  input: unknown
): Promise<AuthActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please enter a valid email address.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const ip = await getClientIp();
  const { email, turnstileToken } = parsed.data;

  const limit = await checkRateLimit({
    key: `auth:forgot:ip:${ip}`,
    limit: 5,
    windowSeconds: 900,
  });
  if (!limit.allowed) {
    return {
      ok: false,
      message: "Too many reset requests. Please try again in 15 minutes.",
    };
  }

  const turnstile = await verifyTurnstileToken({
    token: turnstileToken,
    remoteIp: ip,
    required: true,
  });
  if (!turnstile.success) {
    return {
      ok: false,
      requiresTurnstile: true,
      message: turnstile.error ?? "Please complete the verification check.",
    };
  }

  const env = getPublicEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return {
      ok: false,
      message:
        "Server configuration error: Supabase environment variables are missing.",
    };
  }
  const hdrs = await headers();
  const forwardedHost = hdrs.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto =
    hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const requestOrigin =
    hdrs.get("origin") ??
    (forwardedHost ? `${forwardedProto}://${forwardedHost}` : null);
  const baseUrl = (requestOrigin || env.NEXT_PUBLIC_APP_URL).replace(/\/$/, "");
  const redirectTo = `${baseUrl}/auth/callback?next=/reset-password`;

  // Prefer custom SMTP / PHP mail webhook when configured to avoid Supabase's 2/hr built-in mail cap.
  const serverEnv = getServerEnv();
  if (hasCustomMailTransport() && serverEnv.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const admin = createSupabaseAdminClient();
      const { data: linkData, error: linkError } =
        await admin.auth.admin.generateLink({
          type: "recovery",
          email,
          options: { redirectTo },
        });
      if (!linkError && linkData?.properties?.hashed_token) {
        const directResetUrl = `${baseUrl}/auth/callback?token_hash=${encodeURIComponent(
          linkData.properties.hashed_token
        )}&type=recovery&next=/reset-password`;
        const mailRes = await sendPasswordResetEmail({
          to: email,
          resetUrl: directResetUrl,
        });
        if (!mailRes.sent && !mailRes.skipped) {
          return {
            ok: false,
            message:
              "Unable to send reset email right now. Please try again shortly.",
          };
        }
      }
      return {
        ok: true,
        message:
          "If an account exists for that email, a password reset link has been sent.",
      };
    } catch {
      console.warn(
        `[auth] Custom recovery email dispatch failed for ${redactEmail(email)}`
      );
      return {
        ok: false,
        message: "Unable to send reset email right now. Please try again.",
      };
    }
  }

  const supabase = await createSupabaseServerClient();
  const { error: resetError } = await supabase.auth.resetPasswordForEmail(
    email,
    {
      redirectTo,
    }
  );

  if (resetError) {
    console.warn(
      `[auth] resetPasswordForEmail failed for ${redactEmail(email)}: ${resetError.message}`
    );
    const msgLower = resetError.message.toLowerCase();
    if (resetError.status === 429 || msgLower.includes("rate limit")) {
      return {
        ok: false,
        message:
          "Password reset email limit reached right now. Please wait a bit before trying again.",
      };
    }
    return {
      ok: false,
      message:
        "Could not send reset email right now. Please try again or contact support.",
    };
  }

  // Generic success response (S7) regardless of whether email exists.
  return {
    ok: true,
    message:
      "If an account exists for that email, a password reset link has been sent.",
  };
}

export async function resetPasswordAction(
  input: unknown
): Promise<AuthActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const env = getPublicEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return {
      ok: false,
      message:
        "Server configuration error: Supabase environment variables are missing.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      message:
        "Your reset session has expired. Request a new password reset link.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return {
      ok: false,
      message: "Unable to update password. Please request a fresh reset link.",
    };
  }

  return { ok: true, redirectTo: "/account" };
}

export async function resendVerificationAction(
  emailInput: string
): Promise<AuthActionResult> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const email = emailInput.trim().toLowerCase();
  if (!email) {
    return { ok: false, message: "Please provide your email address." };
  }

  const ip = await getClientIp();
  const limit = await checkRateLimit({
    key: `auth:resend:${ip}`,
    limit: 3,
    windowSeconds: 900,
  });
  if (!limit.allowed) {
    return {
      ok: false,
      message: "Please wait a few minutes before requesting another email.",
    };
  }

  const env = getPublicEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return {
      ok: false,
      message:
        "Server configuration error: Supabase environment variables are missing.",
    };
  }

  const supabase = await createSupabaseServerClient();
  await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/auth/callback?verified=1&next=/`,
    },
  });

  return {
    ok: true,
    message:
      "If your account is awaiting verification, a new verification email has been sent.",
  };
}

export async function signOutAction(): Promise<void> {
  await assertSameOrigin();
  const env = getPublicEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    redirect("/");
  }

  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}
