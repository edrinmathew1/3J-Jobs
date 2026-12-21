import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import {
  isAdminProtectedPath,
  isCandidateProtectedPath,
  resolveHostRouting,
} from "@/lib/auth/middleware-logic";
import type { Database } from "@/lib/supabase/database.types";

export async function middleware(request: NextRequest) {
  const env = getPublicEnv();
  const pathname = request.nextUrl.pathname;

  const hostDecision = resolveHostRouting({
    host: request.headers.get("host"),
    pathname,
    siteHost: env.NEXT_PUBLIC_SITE_HOST,
    crmHost: env.NEXT_PUBLIC_CRM_HOST,
  });

  if (hostDecision.kind === "not_found") {
    return new NextResponse("Not Found", { status: 404 });
  }

  const effectivePathname = hostDecision.pathname ?? pathname;

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  if (hostDecision.kind === "rewrite" && hostDecision.pathname) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = hostDecision.pathname;
    response = NextResponse.rewrite(rewriteUrl, {
      request: {
        headers: request.headers,
      },
    });
  }

  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return response;
  }

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response =
            hostDecision.kind === "rewrite" && hostDecision.pathname
              ? NextResponse.rewrite(
                  (() => {
                    const u = request.nextUrl.clone();
                    u.pathname = hostDecision.pathname!;
                    return u;
                  })(),
                  { request: { headers: request.headers } }
                )
              : NextResponse.next({
                  request: { headers: request.headers },
                });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const needsCandidateAuth = isCandidateProtectedPath(effectivePathname);
  const needsAdminAuth = isAdminProtectedPath(effectivePathname);
  const hasSupabaseCookies = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  // Skip remote auth round-trip on public routes with no Supabase session cookie
  if (!needsCandidateAuth && !needsAdminAuth && !hasSupabaseCookies) {
    return response;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (needsCandidateAuth) {
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", effectivePathname);
      return NextResponse.redirect(loginUrl);
    }
    if (!user.email_confirmed_at) {
      const verifyUrl = request.nextUrl.clone();
      verifyUrl.pathname = "/verify";
      return NextResponse.redirect(verifyUrl);
    }
  }

  if (needsAdminAuth) {
    if (!user) {
      const adminLoginUrl = request.nextUrl.clone();
      adminLoginUrl.pathname = "/admin/login";
      return NextResponse.redirect(adminLoginUrl);
    }

    const [{ data: staffRow }, { data: aal }] = await Promise.all([
      supabase
        .from("staff")
        .select("role, is_active")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ]);

    if (!staffRow || !staffRow.is_active) {
      const adminLoginUrl = request.nextUrl.clone();
      adminLoginUrl.pathname = "/admin/login";
      adminLoginUrl.searchParams.set("error", "unauthorized");
      return NextResponse.redirect(adminLoginUrl);
    }

    if (
      (staffRow.role === "admin" || staffRow.role === "super_admin") &&
      aal?.currentLevel !== "aal2"
    ) {
      const mfaUrl = request.nextUrl.clone();
      mfaUrl.pathname = "/admin/2fa";
      return NextResponse.redirect(mfaUrl);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
