import { describe, expect, it } from "vitest";
import {
  formatExperienceRange,
  formatSalaryRange,
  isJobAcceptingApplications,
} from "./format";

describe("job formatters", () => {
  it("formats experience ranges cleanly", () => {
    expect(formatExperienceRange(0, null)).toBe("Fresher (0 yrs)");
    expect(formatExperienceRange(4, 8)).toBe("4–8 yrs");
    expect(formatExperienceRange(3, 3)).toBe("3+ yrs");
  });

  it("hides salary when showSalary is false and formats INR when true", () => {
    expect(
      formatSalaryRange({
        showSalary: false,
        min: 1000000,
        max: 1500000,
        currency: "INR",
        period: "year",
      })
    ).toBeNull();

    const formatted = formatSalaryRange({
      showSalary: true,
      min: 1200000,
      max: 1800000,
      currency: "INR",
      period: "year",
    });
    expect(formatted).toContain("12,00,000");
    expect(formatted).toContain("18,00,000");
    expect(formatted).toContain("/ year");
  });

  it("disables applications when status is not published or closing date has passed", () => {
    const today = new Date("2026-12-21T10:00:00Z");
    expect(isJobAcceptingApplications("published", "2026-12-25", today)).toBe(
      true
    );
    expect(isJobAcceptingApplications("published", "2026-12-21", today)).toBe(
      true
    );
    expect(isJobAcceptingApplications("published", "2026-12-20", today)).toBe(
      false
    );
    expect(isJobAcceptingApplications("draft", "2026-12-25", today)).toBe(
      false
    );
    expect(isJobAcceptingApplications("closed", null, today)).toBe(false);
  });
});
