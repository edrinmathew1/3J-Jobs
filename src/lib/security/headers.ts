import type { NextResponse } from "next/server";

export interface CspOptions {
  nonce: string;
  supabaseUrl?: string;
  sentryDsn?: string;
  isDev?: boolean;
  upgradeInsecure?: boolean;
}

function getOrigin(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
}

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
 * Build strict nonce-based Content-Security-Policy header covering both
 * the public portal (Turnstile + PWA + Supabase) and Admin CRM (Realtime + Storage).
 */
export function buildCspHeader({
  nonce,
  supabaseUrl,
  sentryDsn,
  isDev = false,
  upgradeInsecure = !isDev,
}: CspOptions): string {
  const supabaseOrigin = getOrigin(supabaseUrl);
  const sentryOrigin = getOrigin(sentryDsn);

  const scriptSrc = isDev
    ? [
        "'self'",
        `'nonce-${nonce}'`,
        "'unsafe-inline'",
        "'unsafe-eval'",
        "https://challenges.cloudflare.com",
      ]
    : [
        "'self'",
        `'nonce-${nonce}'`,
        "'strict-dynamic'",
        "https://challenges.cloudflare.com",
      ];

  const imgSrc = [
    "'self'",
    "data:",
    "blob:",
    "https://*.supabase.co",
    ...(supabaseOrigin ? [supabaseOrigin] : []),
  ];

  const connectSrc = [
    "'self'",
    "https://challenges.cloudflare.com",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    ...(supabaseOrigin
      ? [supabaseOrigin, supabaseOrigin.replace(/^http/, "ws")]
      : []),
    ...(sentryOrigin ? [sentryOrigin] : []),
  ];

  const directives = [
    "default-src 'self'",
    `script-src ${Array.from(new Set(scriptSrc)).join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${Array.from(new Set(imgSrc)).join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${Array.from(new Set(connectSrc)).join(" ")}`,
    "frame-src https://challenges.cloudflare.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(upgradeInsecure ? ["upgrade-insecure-requests"] : []),
  ];

  return directives.join("; ");
}

/** Backwards-compatible alias for CRM CSP tests and callers. */
export function buildContentSecurityPolicy(params: {
  nonce: string;
  isProd: boolean;
  isHttps?: boolean;
  supabaseUrl?: string;
  sentryDsn?: string;
}): string {
  return buildCspHeader({
    nonce: params.nonce,
    supabaseUrl: params.supabaseUrl,
    sentryDsn: params.sentryDsn,
    isDev: !params.isProd,
    upgradeInsecure: params.isProd && (params.isHttps ?? true),
  });
}

export const STATIC_SECURITY_HEADERS: ReadonlyArray<{
  key: string;
  value: string;
}> = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin",
  },
];

export function applySecurityHeaders<T extends Response | NextResponse>(
  response: T,
  cspOrParams:
    | string
    | {
        nonce: string;
        isProd: boolean;
        isHttps?: boolean;
        supabaseUrl?: string;
        sentryDsn?: string;
      }
): T {
  const cspHeader =
    typeof cspOrParams === "string"
      ? cspOrParams
      : buildContentSecurityPolicy(cspOrParams);

  response.headers.set("Content-Security-Policy", cspHeader);
  for (const header of STATIC_SECURITY_HEADERS) {
    response.headers.set(header.key, header.value);
  }
  return response;
}
