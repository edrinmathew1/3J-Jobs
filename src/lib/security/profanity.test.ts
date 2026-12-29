import { describe, expect, it } from "vitest";
import { redactInappropriateLanguage } from "@/lib/security/profanity";

describe("redactInappropriateLanguage", () => {
  it("leaves professional remarks unchanged", () => {
    const input =
      "I am passionate about building accessible Next.js applications and available to join in 30 days.";
    const res = redactInappropriateLanguage(input);
    expect(res.redacted).toBe(false);
    expect(res.text).toBe(input);
  });

  it("redacts inappropriate words and leetspeak variants", () => {
    const res = redactInappropriateLanguage(
      "This is bullshit and f@ck sh1t testing."
    );
    expect(res.redacted).toBe(true);
    expect(res.text).not.toMatch(/bullshit/i);
    expect(res.text).toContain("[redacted]");
  });

  it("does not trigger false positives inside normal words", () => {
    const input = "I assisted with class assignments and analytics.";
    const res = redactInappropriateLanguage(input);
    expect(res.redacted).toBe(false);
    expect(res.text).toBe(input);
  });
});
