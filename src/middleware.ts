import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import {
  isAdminProtectedPath,
  isCandidateProtectedPath,
  resolveHostRouting,
} from "@/lib/auth/middleware-logic";
import {
  applySecurityHeaders,
  buildCspHeader,
  generateCspNonce,
} from "@/lib/security/headers";
import type { Database } from "@/lib/supabase/database.types";

export async function middleware(request: NextRequest) {
  const env = getPublicEnv();
  const pathname = request.nextUrl.pathname;
  const nonce = generateCspNonce();
  const isProd = process.env.NODE_ENV === "production";
  const hostHeader = request.headers.get("host")?.toLowerCase() ?? "";
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const isLocalhost =
    hostHeader.startsWith("localhost") || hostHeader.startsWith("127.0.0.1");
  const isHttps =
    request.nextUrl.protocol === "https:" || forwardedProto === "https";

  const cspHeader = buildCspHeader({
    nonce,
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
    sentryDsn: env.NEXT_PUBLIC_SENTRY_DSN,
    isDev: !isProd,
    upgradeInsecure: isProd && isHttps && !isLocalhost,
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const finalize = (res: NextResponse): NextResponse =>
    applySecurityHeaders(res, {
      nonce,
      isProd,
      isHttps: isHttps && !isLocalhost,
      supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
      sentryDsn: env.NEXT_PUBLIC_SENTRY_DSN,
    });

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

  const createResponseWithHeaders = () =>
    hostDecision.kind === "rewrite" && hostDecision.pathname
      ? NextResponse.rewrite(
          (() => {
            const u = request.nextUrl.clone();
            u.pathname = hostDecision.pathname!;
            return u;
          })(),
          { request: { headers: requestHeaders } }
        )
      : NextResponse.next({ request: { headers: requestHeaders } });

  let response = createResponseWithHeaders();

  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return finalize(response);
  }

  const needsCandidateAuth = isCandidateProtectedPath(effectivePathname);
  const needsAdminAuth = isAdminProtectedPath(effectivePathname);
  const hasSupabaseCookies = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  // Skip remote Supabase auth checks on public routes with no session cookie.
  if (!needsCandidateAuth && !needsAdminAuth && !hasSupabaseCookies) {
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
          response = createResponseWithHeaders();
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Fast cryptographic JWT claims check (~1ms cached JWKS) with fallback to
  // remote getUser() only when claims are unavailable or expired.
  let userId: string | null = null;
  let emailConfirmed = false;
  let jwtAal: string | null = null;

  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims as
    | {
        sub?: string;
        aal?: string;
        email_confirmed_at?: string | null;
        user_metadata?: { email_verified?: boolean };
        app_metadata?: { provider?: string };
      }
    | undefined;

  if (claims?.sub) {
    userId = claims.sub;
    jwtAal = claims.aal ?? null;
    emailConfirmed = Boolean(
      claims.email_confirmed_at || claims.user_metadata?.email_verified
    );
  }

  // Only invoke remote getUser() if local JWT claims are missing/ambiguous or
  // candidate email confirmation isn't explicitly present in JWT metadata.
  if (!userId || (needsCandidateAuth && !emailConfirmed)) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;
    emailConfirmed = Boolean(user?.email_confirmed_at);
  }

  if (needsCandidateAuth) {
    if (!userId) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", effectivePathname);
      return finalize(NextResponse.redirect(loginUrl));
    }
    if (!emailConfirmed) {
      const verifyUrl = request.nextUrl.clone();
      verifyUrl.pathname = "/verify";
      return finalize(NextResponse.redirect(verifyUrl));
    }
  }

  if (needsAdminAuth) {
    if (!userId) {
      const adminLoginUrl = request.nextUrl.clone();
      adminLoginUrl.pathname = "/admin/login";
      return finalize(NextResponse.redirect(adminLoginUrl));
    }

    const isPrefetch =
      request.headers.get("next-router-prefetch") === "1" ||
      request.headers.get("purpose") === "prefetch";
    const isRsc = request.headers.get("rsc") === "1";

    // Avoid duplicating the Postgres staff query during hover prefetches and internal
    // App Router RSC transitions; full document loads, Server Pages (requireActiveStaff),
    // Route Handlers, and Server Actions enforce live Postgres staff + getUser checks.
    if (!isPrefetch && !isRsc) {
      const { data: staffRow } = await supabase
        .from("staff")
        .select("role, is_active")
        .eq("user_id", userId)
        .maybeSingle();

      if (!staffRow || !staffRow.is_active) {
        const adminLoginUrl = request.nextUrl.clone();
        adminLoginUrl.pathname = "/admin/login";
        adminLoginUrl.searchParams.set("error", "unauthorized");
        return finalize(NextResponse.redirect(adminLoginUrl));
      }

      if (
        (staffRow.role === "admin" || staffRow.role === "super_admin") &&
        jwtAal !== "aal2"
      ) {
        const { data: aal } =
          await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal?.currentLevel !== "aal2") {
          const mfaUrl = request.nextUrl.clone();
          mfaUrl.pathname = "/admin/2fa";
          return finalize(NextResponse.redirect(mfaUrl));
        }
      }
    }
  }

  return finalize(response);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
