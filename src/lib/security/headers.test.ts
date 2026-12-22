import { describe, expect, it } from "vitest";
import {
  STATIC_SECURITY_HEADERS,
  buildCspHeader,
} from "@/lib/security/headers";

describe("security headers & nonce CSP", () => {
  it("builds production CSP with nonce, no unsafe-inline scripts, and strict allow-list", () => {
    const csp = buildCspHeader({
      nonce: "abc123nonce",
      supabaseUrl: "https://proj.supabase.co/rest/v1",
      sentryDsn: "https://key@o123.ingest.sentry.io/456",
      isDev: false,
    });

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("'nonce-abc123nonce'");
    expect(csp).toContain("https://challenges.cloudflare.com");
    expect(csp).toContain("https://proj.supabase.co");
    expect(csp).toContain("wss://proj.supabase.co");
    expect(csp).toContain("https://o123.ingest.sentry.io");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it("includes HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy, and nosniff", () => {
    const map = new Map(
      STATIC_SECURITY_HEADERS.map((h) => [h.key.toLowerCase(), h.value])
    );

    expect(map.get("strict-transport-security")).toContain("preload");
    expect(map.get("x-frame-options")).toBe("DENY");
    expect(map.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(map.get("permissions-policy")).toContain("camera=()");
    expect(map.get("x-content-type-options")).toBe("nosniff");
  });
});
