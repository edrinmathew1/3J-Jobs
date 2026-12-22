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

export function buildCspHeader({
  nonce,
  supabaseUrl,
  sentryDsn,
  isDev = false,
  upgradeInsecure = !isDev,
}: CspOptions): string {
  const supabaseOrigin = getOrigin(supabaseUrl);
  const sentryOrigin = getOrigin(sentryDsn);

  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "https://challenges.cloudflare.com",
    ...(isDev ? ["'unsafe-eval'"] : []),
  ];

  const imgSrc = [
    "'self'",
    "data:",
    "blob:",
    ...(supabaseOrigin ? [supabaseOrigin] : []),
  ];

  const connectSrc = [
    "'self'",
    "https://challenges.cloudflare.com",
    ...(supabaseOrigin
      ? [supabaseOrigin, supabaseOrigin.replace(/^http/, "ws")]
      : []),
    ...(sentryOrigin ? [sentryOrigin] : []),
  ];

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSrc.join(" ")}`,
    "font-src 'self'",
    `connect-src ${connectSrc.join(" ")}`,
    "frame-src https://challenges.cloudflare.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(upgradeInsecure ? ["upgrade-insecure-requests"] : []),
  ];

  return directives.join("; ");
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
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
];

export function applySecurityHeaders(
  response: Response,
  cspHeader: string
): void {
  response.headers.set("Content-Security-Policy", cspHeader);
  for (const header of STATIC_SECURITY_HEADERS) {
    response.headers.set(header.key, header.value);
  }
}
