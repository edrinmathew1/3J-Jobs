import { describe, expect, it } from "vitest";
import { getPublicEnv, getServerEnv } from "./env";

describe("env validation", () => {
  it("parses defaults for public env", () => {
    const parsed = getPublicEnv({});
    expect(parsed.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(parsed.NEXT_PUBLIC_APP_NAME).toBe("3J Infotech Careers");
  });

  it("rejects invalid public app url", () => {
    expect(() =>
      getPublicEnv({ NEXT_PUBLIC_APP_URL: "not-a-valid-url" })
    ).toThrow();
  });

  it("throws if getServerEnv is invoked with a simulated browser window", () => {
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: {},
      configurable: true,
    });
    try {
      expect(() => getServerEnv({})).toThrow(/never be called in client code/i);
    } finally {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
      });
    }
  });
});
