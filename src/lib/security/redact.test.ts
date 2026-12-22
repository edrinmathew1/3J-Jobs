import { describe, expect, it } from "vitest";
import {
  escapeIlikePattern,
  redactEmail,
  redactPhone,
  sanitizeFilterSearch,
} from "./redact";

describe("Redaction and query filter sanitization", () => {
  it("masks emails and phone numbers without exposing PII", () => {
    expect(redactEmail("edrin@3jinfotechsolutions.com")).toBe(
      "e***@3jinfotechsolutions.com"
    );
    expect(redactPhone("+91 9876543210")).toBe("***10");
  });

  it("escapes SQL ILIKE wildcards and strips PostgREST filter operators", () => {
    expect(escapeIlikePattern("first_last%\\")).toBe("first\\_last\\%\\\\");
    expect(sanitizeFilterSearch("dev,email.eq.foo()_100%")).toBe(
      "dev email.eq.foo \\_100\\%"
    );
  });
});
