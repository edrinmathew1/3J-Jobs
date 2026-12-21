import { describe, expect, it } from "vitest";
import { parseJobFilters } from "./queries";

describe("parseJobFilters", () => {
  it("parses and trims valid search params", () => {
    const parsed = parseJobFilters({
      q: "  nextjs  ",
      domain: "software-engineering",
      work_mode: "remote",
      sort: "closing_soon",
      page: "2",
    });
    expect(parsed).toEqual({
      q: "nextjs",
      domain: "software-engineering",
      location: undefined,
      work_mode: "remote",
      job_type: undefined,
      exp: undefined,
      sort: "closing_soon",
      page: 2,
    });
  });

  it("falls back safely when invalid filter values are passed", () => {
    const parsed = parseJobFilters({
      work_mode: "invalid_mode",
      page: "-5",
    });
    expect(parsed).toEqual({ sort: "newest", page: 1 });
  });
});
