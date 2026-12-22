import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import {
  isAdminProtectedPath,
  isCandidateProtectedPath,
  resolveHostRouting,
} from "@/lib/auth/middleware-logic";
import { applySecurityHeaders, buildCspHeader } from "@/lib/security/headers";
import type { Database } from "@/lib/supabase/database.types";

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export async function middleware(request: NextRequest) {
  const env = getPublicEnv();
  const pathname = request.nextUrl.pathname;
  const nonce = generateNonce();
  const hostHeader = request.headers.get("host")?.toLowerCase() ?? "";
  const isLocalhost =
    hostHeader.startsWith("localhost") || hostHeader.startsWith("127.0.0.1");
  const cspHeader = buildCspHeader({
    nonce,
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
    sentryDsn: env.NEXT_PUBLIC_SENTRY_DSN,
    isDev: process.env.NODE_ENV !== "production",
    upgradeInsecure: process.env.NODE_ENV === "production" && !isLocalhost,
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const finalize = (res: NextResponse): NextResponse => {
    applySecurityHeaders(res, cspHeader);
    return res;
  };

  const hostDecision = resolveHostRouting({
    host: request.headers.get("host"),
    pathname,
    siteHost: env.NEXT_PUBLIC_SITE_HOST,
    crmHost: env.NEXT_PUBLIC_CRM_HOST,
  });

  if (hostDecision.kind === "not_found") {
    return finalize(new NextResponse("Not Found", { status: 404 }));
  }

  const effectivePathname = hostDecision.pathname ?? pathname;

  let response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  if (hostDecision.kind === "rewrite" && hostDecision.pathname) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = hostDecision.pathname;
    response = NextResponse.rewrite(rewriteUrl, {
      request: {
        headers: requestHeaders,
      },
    });
  }

  // Only perform remote Supabase auth checks on routes that actually require them.
  // Public routes and RSC prefetches return immediately without a network round-trip.
  const requiresAuthCheck =
    isCandidateProtectedPath(effectivePathname) ||
    isAdminProtectedPath(effectivePathname);

  if (
    !requiresAuthCheck ||
    !env.NEXT_PUBLIC_SUPABASE_URL ||
    !env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return finalize(response);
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
                  { request: { headers: requestHeaders } }
                )
              : NextResponse.next({
                  request: { headers: requestHeaders },
                });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isCandidateProtectedPath(effectivePathname)) {
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", effectivePathname);
      return finalize(NextResponse.redirect(loginUrl));
    }
    if (!user.email_confirmed_at) {
      const verifyUrl = request.nextUrl.clone();
      verifyUrl.pathname = "/verify";
      return finalize(NextResponse.redirect(verifyUrl));
    }
  }

  if (isAdminProtectedPath(effectivePathname)) {
    if (!user) {
      const adminLoginUrl = request.nextUrl.clone();
      adminLoginUrl.pathname = "/admin/login";
      return finalize(NextResponse.redirect(adminLoginUrl));
    }

    const { data: staffRow } = await supabase
      .from("staff")
      .select("role, is_active")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!staffRow || !staffRow.is_active) {
      const adminLoginUrl = request.nextUrl.clone();
      adminLoginUrl.pathname = "/admin/login";
      adminLoginUrl.searchParams.set("error", "unauthorized");
      return finalize(NextResponse.redirect(adminLoginUrl));
    }

    if (staffRow.role === "admin" || staffRow.role === "super_admin") {
      const { data: aal } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel !== "aal2") {
        const mfaUrl = request.nextUrl.clone();
        mfaUrl.pathname = "/admin/2fa";
        return finalize(NextResponse.redirect(mfaUrl));
      }
    }
  }

  return finalize(response);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
