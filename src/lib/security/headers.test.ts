import { NextResponse } from "next/server";
import { describe, expect, it } from "vitest";
import {
  STATIC_SECURITY_HEADERS,
  applySecurityHeaders,
  buildContentSecurityPolicy,
  buildCspHeader,
  generateCspNonce,
} from "@/lib/security/headers";

describe("Security headers & nonce CSP", () => {
  it("generates unique random CSP nonces", () => {
    const a = generateCspNonce();
    const b = generateCspNonce();
    expect(a.length).toBeGreaterThanOrEqual(16);
    expect(a).not.toBe(b);
  });

  it("builds production CSP with nonce, strict-dynamic, and allow-listed origins", () => {
    const csp = buildCspHeader({
      nonce: "abc123nonce",
      supabaseUrl: "https://proj.supabase.co/rest/v1",
      sentryDsn: "https://key@o123.ingest.sentry.io/456",
      isDev: false,
    });

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("'nonce-abc123nonce'");
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).toContain("https://challenges.cloudflare.com");
    expect(csp).toContain("https://proj.supabase.co");
    expect(csp).toContain("wss://proj.supabase.co");
    expect(csp).toContain("https://o123.ingest.sentry.io");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  it("builds production CSP via buildContentSecurityPolicy and applies HSTS & defense headers", () => {
    const csp = buildContentSecurityPolicy({
      nonce: "test-nonce-123",
      isProd: true,
    });
    expect(csp).toContain("'nonce-test-nonce-123'");

    const res = applySecurityHeaders(NextResponse.next(), {
      nonce: "abc",
      isProd: true,
    });
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin"
    );
    expect(res.headers.get("Permissions-Policy")).toContain("camera=()");
    expect(res.headers.get("Strict-Transport-Security")).toContain("preload");

    const staticKeys = STATIC_SECURITY_HEADERS.map((h) => h.key.toLowerCase());
    expect(staticKeys).toContain("strict-transport-security");
    expect(staticKeys).toContain("x-frame-options");
  });
});
