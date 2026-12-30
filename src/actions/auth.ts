"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  hasCustomMailTransport,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "@/lib/email/mailer";
import { getPublicEnv, getServerEnv } from "@/lib/env";
import {
  ensureCandidateProfile,
  linkGuestApplicationsForVerifiedUser,
} from "@/lib/auth/session";
import {
  assertSameOrigin,
  getClientIp,
  resolveRequestBaseUrl,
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
  const baseUrl = await resolveRequestBaseUrl();
  const callbackUrl = `${baseUrl}/auth/callback?verified=1&next=/`;
  const userMetadata = {
    full_name: fullName,
    phone: normalizedPhone,
    domain_id: domainId || null,
    expected_salary: expectedSalary,
    salary_currency: salaryCurrency,
    salary_period: salaryPeriod,
    experience_years: experienceYears,
    qualification,
    consent_at: consentAt,
  };

  // Prefer Nodemailer SMTP / webhook when configured so verification emails do not hit Supabase's 2/hr limit.
  const serverEnv = getServerEnv();
  if (hasCustomMailTransport() && serverEnv.SUPABASE_SERVICE_ROLE_KEY) {
    const admin = createSupabaseAdminClient();
    const { data: linkData, error: linkError } =
      await admin.auth.admin.generateLink({
        type: "signup",
        email,
        password,
        options: {
          redirectTo: callbackUrl,
          data: userMetadata,
        },
      });

    if (linkError) {
      const msgLower = linkError.message.toLowerCase();
      if (
        msgLower.includes("already") ||
        msgLower.includes("exists") ||
        msgLower.includes("registered")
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
      console.warn(
        "Custom sign-up link generation failed:",
        redactEmail(email)
      );
      return {
        ok: false,
        message:
          "Unable to complete registration. If you already have an account, please sign in or reset your password.",
      };
    }

    if (linkData?.properties?.hashed_token) {
      const verifyUrl = `${baseUrl}/auth/callback?token_hash=${encodeURIComponent(
        linkData.properties.hashed_token
      )}&type=signup&verified=1&next=/`;
      const mailRes = await sendVerificationEmail({
        to: email,
        fullName,
        verifyUrl,
      });
      if (!mailRes.sent && !mailRes.skipped) {
        return {
          ok: false,
          message:
            "Account created, but verification email failed to send. Please use Resend on the verification page.",
        };
      }
    }

    return {
      ok: true,
      redirectTo: `/verify?email=${encodeURIComponent(email)}`,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: callbackUrl,
      data: userMetadata,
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
  const baseUrl = await resolveRequestBaseUrl();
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

  const baseUrl = await resolveRequestBaseUrl();
  const callbackUrl = `${baseUrl}/auth/callback?verified=1&next=/`;

  const serverEnv = getServerEnv();
  if (hasCustomMailTransport() && serverEnv.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const admin = createSupabaseAdminClient();
      const { data: usersList } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const existingUser = usersList?.users.find(
        (u) => u.email?.toLowerCase() === email
      );
      if (existingUser && !existingUser.email_confirmed_at) {
        const { data: linkData, error: linkErr } =
          await admin.auth.admin.generateLink({
            type: "magiclink",
            email,
            options: { redirectTo: callbackUrl },
          });
        if (!linkErr && linkData?.properties?.hashed_token) {
          const verifyUrl = `${baseUrl}/auth/callback?token_hash=${encodeURIComponent(
            linkData.properties.hashed_token
          )}&type=magiclink&verified=1&next=/`;
          await sendVerificationEmail({
            to: email,
            fullName:
              (existingUser.user_metadata?.full_name as string | undefined) ??
              undefined,
            verifyUrl,
          });
        }
      }
      return {
        ok: true,
        message:
          "If your account is awaiting verification, a new verification email has been sent.",
      };
    } catch {
      return {
        ok: false,
        message: "Unable to resend verification email right now.",
      };
    }
  }

  const supabase = await createSupabaseServerClient();
  const { error: resendErr } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: callbackUrl,
    },
  });

  if (resendErr) {
    console.warn(`[auth] resend failed for ${redactEmail(email)}`);
    if (
      resendErr.status === 429 ||
      resendErr.message.toLowerCase().includes("rate limit")
    ) {
      return {
        ok: false,
        message:
          "Email rate limit reached right now. Please wait a bit before requesting another verification email.",
      };
    }
  }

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
