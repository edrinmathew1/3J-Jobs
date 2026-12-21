import { NextResponse } from "next/server";
import { describe, expect, it } from "vitest";
import {
  applySecurityHeaders,
  buildContentSecurityPolicy,
  generateCspNonce,
} from "./headers";

describe("Security headers and nonce-based CSP", () => {
  it("generates unique random CSP nonces", () => {
    const a = generateCspNonce();
    const b = generateCspNonce();
    expect(a.length).toBeGreaterThanOrEqual(16);
    expect(a).not.toBe(b);
  });

  it("builds production CSP with nonce, strict-dynamic, and frame-ancestors none", () => {
    const csp = buildContentSecurityPolicy({
      nonce: "test-nonce-123",
      isProd: true,
    });
    expect(csp).toContain("'nonce-test-nonce-123'");
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it("applies required defense-in-depth headers including HSTS in production", () => {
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
    expect(res.headers.get("Strict-Transport-Security")).toContain("max-age=");
  });
});
