import { describe, expect, it } from "vitest";
import { buildResumeStoragePath, hasValidResumeMagicBytes } from "./resume";

describe("resume security helpers", () => {
  it("validates PDF, DOC, and DOCX magic bytes and rejects disguised executables", () => {
    const pdfBytes = new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34,
    ]);
    const docBytes = new Uint8Array([
      0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1,
    ]);
    const docxBytes = new Uint8Array([
      0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00,
    ]);
    const exeBytes = new Uint8Array([
      0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00,
    ]);

    expect(hasValidResumeMagicBytes(pdfBytes, ".pdf")).toBe(true);
    expect(hasValidResumeMagicBytes(docBytes, ".doc")).toBe(true);
    expect(hasValidResumeMagicBytes(docxBytes, ".docx")).toBe(true);
    expect(hasValidResumeMagicBytes(exeBytes, ".pdf")).toBe(false);
    expect(hasValidResumeMagicBytes(exeBytes, ".docx")).toBe(false);
  });

  it("generates randomized storage paths without leaking original filename", () => {
    const p1 = buildResumeStoragePath("user-123", ".pdf");
    const p2 = buildResumeStoragePath("user-123", ".pdf");
    expect(p1).toMatch(/^user-123\/[0-9a-f-]{36}\.pdf$/);
    expect(p1).not.toBe(p2);
  });
});
