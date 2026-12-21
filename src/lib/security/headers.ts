import type { NextResponse } from "next/server";

/** Generate a 128-bit cryptographic CSP nonce usable in Edge/Node runtimes. */
export function generateCspNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let binary = "";
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary);
}

/**
 * Build strict nonce-based Content-Security-Policy header.
 * Allows Turbopack/React dev tooling in non-production while enforcing
 * `'nonce-...'` + `'strict-dynamic'` and `frame-ancestors 'none'` in production.
 */
export function buildContentSecurityPolicy(params: {
  nonce: string;
  isProd: boolean;
  isHttps?: boolean;
}): string {
  const { nonce, isProd, isHttps = isProd } = params;

  const scriptSrc = isProd
    ? `'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com`
    : `'self' 'nonce-${nonce}' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com`;

  const directives = [
    `default-src 'self'`,
    `script-src ${scriptSrc}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: https://*.supabase.co`,
    `font-src 'self' data:`,
    `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com`,
    `frame-src https://challenges.cloudflare.com`,
    `frame-ancestors 'none'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
  ];

  if (isProd && isHttps) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

/** Apply security headers to middleware responses without wildcard CORS. */
export function applySecurityHeaders(
  response: NextResponse,
  params: { nonce: string; isProd: boolean; isHttps?: boolean }
): NextResponse {
  const isHttps = params.isHttps ?? params.isProd;
  response.headers.set(
    "Content-Security-Policy",
    buildContentSecurityPolicy({ ...params, isHttps })
  );
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), interest-cohort=()"
  );
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");

  if (params.isProd && isHttps) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload"
    );
  }

  return response;
}
