import { describe, expect, it } from "vitest";
import {
  resetPasswordSchema,
  resumeUploadRequestSchema,
  signUpSchema,
} from "./auth";

describe("auth validation schemas", () => {
  const validSignUp = {
    fullName: "Ananya Krishnan",
    phone: "+91 98765 43210",
    email: "ananya@example.com",
    password: "secure-passphrase-10",
    domainId: "",
    expectedSalary: 1200000,
    salaryCurrency: "INR" as const,
    salaryPeriod: "year" as const,
    experienceYears: 3,
    qualification: "B.Tech CSE",
    consentAccepted: true,
  };

  it("accepts valid signup payload and rejects short password or missing DPDP consent", () => {
    expect(signUpSchema.safeParse(validSignUp).success).toBe(true);
    expect(
      signUpSchema.safeParse({ ...validSignUp, password: "short" }).success
    ).toBe(false);
    expect(
      signUpSchema.safeParse({ ...validSignUp, consentAccepted: false }).success
    ).toBe(false);
    expect(
      signUpSchema.safeParse({ ...validSignUp, phone: "123" }).success
    ).toBe(false);
  });

  it("enforces matching confirmation password on reset", () => {
    expect(
      resetPasswordSchema.safeParse({
        password: "new-password-123",
        confirmPassword: "new-password-123",
      }).success
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({
        password: "new-password-123",
        confirmPassword: "different-password",
      }).success
    ).toBe(false);
  });

  it("validates resume file metadata limits and MIME types", () => {
    expect(
      resumeUploadRequestSchema.safeParse({
        fileName: "cv.pdf",
        fileType: "application/pdf",
        fileSize: 1024 * 500,
      }).success
    ).toBe(true);

    expect(
      resumeUploadRequestSchema.safeParse({
        fileName: "malware.exe",
        fileType: "application/x-msdownload",
        fileSize: 1024,
      }).success
    ).toBe(false);

    expect(
      resumeUploadRequestSchema.safeParse({
        fileName: "huge.pdf",
        fileType: "application/pdf",
        fileSize: 6 * 1024 * 1024,
      }).success
    ).toBe(false);
  });
});
