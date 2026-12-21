import { describe, expect, it } from "vitest";
import { sanitizeRedirectPath } from "./origin";

describe("sanitizeRedirectPath", () => {
  it("allows safe relative paths and blocks open redirects", () => {
    expect(sanitizeRedirectPath("/my-applications")).toBe("/my-applications");
    expect(sanitizeRedirectPath("//evil.example.com")).toBe("/account");
    expect(sanitizeRedirectPath("https://evil.example.com")).toBe("/account");
    expect(sanitizeRedirectPath("/\\evil")).toBe("/account");
    expect(sanitizeRedirectPath(undefined)).toBe("/account");
  });
});
