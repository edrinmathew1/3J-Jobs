import { describe, expect, it } from "vitest";
import { buildCsvDocument, sanitizeCsvCell } from "./csv";

describe("CSV export formula injection protection", () => {
  it("prefixes cells starting with =, +, -, @, tab, or CR (even after whitespace) with a single quote", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe(
      "\"'=CMD|' /C calc'!A0\""
    );
    expect(sanitizeCsvCell("  =SUM(A1:A2)")).toBe('"\'  =SUM(A1:A2)"');
    expect(sanitizeCsvCell("+1+1")).toBe('"\'+1+1"');
    expect(sanitizeCsvCell("-2+3")).toBe('"\'-2+3"');
    expect(sanitizeCsvCell("@SUM(1,2)")).toBe('"\'@SUM(1,2)"');
    expect(sanitizeCsvCell("\t=1")).toBe('"\'\t=1"');
    expect(sanitizeCsvCell("\r=1")).toBe('"\'\r=1"');
  });

  it("escapes embedded double quotes and builds RFC-4180 CRLF documents", () => {
    const csv = buildCsvDocument(
      ["Name", "Note"],
      [['Ananya "Dev"', "Safe value"]]
    );
    expect(csv).toBe('"Name","Note"\r\n"Ananya ""Dev""","Safe value"');
  });
});
