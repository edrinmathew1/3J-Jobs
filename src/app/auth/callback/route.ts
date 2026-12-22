import { NextResponse, type NextRequest } from "next/server";
import {
  ensureCandidateProfile,
  linkGuestApplicationsForVerifiedUser,
} from "@/lib/auth/session";
import { sanitizeRedirectPath } from "@/lib/security/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const isEmailVerification = searchParams.get("verified") === "1";
  const nextPath = sanitizeRedirectPath(
    searchParams.get("next"),
    isEmailVerification ? "/" : "/account"
  );

  if (!code) {
    return NextResponse.redirect(
      isEmailVerification
        ? `${origin}/verify?status=error&reason=missing_code`
        : `${origin}/login?error=missing_code`
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(
      isEmailVerification
        ? `${origin}/verify?status=error&reason=invalid_or_expired`
        : `${origin}/login?error=auth_callback_failed`
    );
  }

  if (data.user.email_confirmed_at) {
    await ensureCandidateProfile(data.user);
    if (data.user.email) {
      await linkGuestApplicationsForVerifiedUser(data.user.id, data.user.email);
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
