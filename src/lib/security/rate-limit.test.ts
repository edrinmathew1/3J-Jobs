// @vitest-environment node
import { describe, expect, it } from "vitest";
import { checkRateLimit, resetMemoryRateLimiterForTests } from "./rate-limit";

describe("checkRateLimit", () => {
  it("blocks requests exceeding the configured window limit", async () => {
    resetMemoryRateLimiterForTests();
    const params = { key: "test:ip:1.2.3.4", limit: 2, windowSeconds: 60 };

    const r1 = await checkRateLimit(params);
    const r2 = await checkRateLimit(params);
    const r3 = await checkRateLimit(params);

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSeconds).toBeGreaterThan(0);
  });
});
