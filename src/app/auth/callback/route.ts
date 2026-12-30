import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import {
  ensureCandidateProfile,
  linkGuestApplicationsForVerifiedUser,
} from "@/lib/auth/session";
import { sanitizeRedirectPath } from "@/lib/security/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "recovery",
  "signup",
  "invite",
  "magiclink",
  "email",
  "email_change",
]);

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpTypeRaw = searchParams.get("type");
  const authError = searchParams.get("error");
  const isEmailVerification = searchParams.get("verified") === "1";
  const nextPath = sanitizeRedirectPath(
    searchParams.get("next"),
    isEmailVerification ? "/" : "/account"
  );

  if (authError) {
    return NextResponse.redirect(
      isEmailVerification
        ? `${origin}/verify?status=error&reason=invalid_or_expired`
        : `${origin}/login?error=auth_callback_failed`
    );
  }

  const supabase = await createSupabaseServerClient();
  let user = null;
  let failed = false;

  if (
    tokenHash &&
    otpTypeRaw &&
    ALLOWED_OTP_TYPES.has(otpTypeRaw as EmailOtpType)
  ) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpTypeRaw as EmailOtpType,
    });
    if (error || !data.user) {
      failed = true;
    } else {
      user = data.user;
    }
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      failed = true;
    } else {
      user = data.user;
    }
  } else {
    return NextResponse.redirect(
      isEmailVerification
        ? `${origin}/verify?status=error&reason=missing_code`
        : `${origin}/login?error=missing_code`
    );
  }

  if (failed || !user) {
    return NextResponse.redirect(
      isEmailVerification
        ? `${origin}/verify?status=error&reason=invalid_or_expired`
        : `${origin}/login?error=auth_callback_failed`
    );
  }

  if (user.email_confirmed_at) {
    await ensureCandidateProfile(user);
    if (user.email) {
      await linkGuestApplicationsForVerifiedUser(user.id, user.email);
    }
  } else {
    return NextResponse.redirect(`${origin}/verify`);
  }

  if (isEmailVerification) {
    return NextResponse.redirect(
      `${origin}/verify?status=verified&next=${encodeURIComponent(nextPath)}`
    );
  }

  return NextResponse.redirect(`${origin}${nextPath}`);
}
