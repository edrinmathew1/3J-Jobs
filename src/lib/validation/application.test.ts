import { describe, expect, it } from "vitest";
import {
  applicationFormSchema,
  resumeUploadRequestSchema,
  submitApplicationSchema,
} from "@/lib/validation/application";
import { MAX_RESUME_BYTES } from "@/lib/security/resume";

const VALID_DOMAIN_ID = "11111111-1111-4111-8111-111111111111";
const VALID_JOB_ID = "22222222-2222-4222-8222-222222222222";

describe("applicationFormSchema", () => {
  it("accepts a valid application with optional salary omitted", () => {
    const res = applicationFormSchema.safeParse({
      fullName: "  Priya Nair  ",
      phone: "+91 98765 43210",
      email: "  Priya.Nair@Example.com ",
      domainId: VALID_DOMAIN_ID,
      expectedSalary: "",
      salaryCurrency: "INR",
      salaryPeriod: "year",
      experienceYears: "3",
      qualification: "B.Tech Computer Science",
      consentAccepted: true,
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.fullName).toBe("Priya Nair");
      expect(res.data.email).toBe("priya.nair@example.com");
      expect(res.data.expectedSalary).toBeNull();
      expect(res.data.experienceYears).toBe(3);
    }
  });

  it("allows 0 years of experience for freshers but rejects empty string", () => {
    const fresher = applicationFormSchema.safeParse({
      fullName: "Arjun Verma",
      phone: "9876543210",
      email: "arjun@example.com",
      domainId: VALID_DOMAIN_ID,
      expectedSalary: 500000,
      salaryCurrency: "INR",
      salaryPeriod: "year",
      experienceYears: 0,
      qualification: "BCA",
      consentAccepted: true,
    });
    expect(fresher.success).toBe(true);

    const missing = applicationFormSchema.safeParse({
      fullName: "Arjun Verma",
      phone: "9876543210",
      email: "arjun@example.com",
      domainId: VALID_DOMAIN_ID,
      experienceYears: "",
      qualification: "BCA",
      consentAccepted: true,
    });
    expect(missing.success).toBe(false);
  });

  it("rejects invalid phone, email, negative salary, and missing DPDP consent", () => {
    const res = applicationFormSchema.safeParse({
      fullName: "A",
      phone: "123",
      email: "not-an-email",
      domainId: "bad-uuid",
      expectedSalary: -100,
      experienceYears: 70,
      qualification: "X",
      consentAccepted: false,
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      const fields = res.error.flatten().fieldErrors;
      expect(fields.fullName).toBeDefined();
      expect(fields.phone).toBeDefined();
      expect(fields.email).toBeDefined();
      expect(fields.domainId).toBeDefined();
      expect(fields.expectedSalary).toBeDefined();
      expect(fields.experienceYears).toBeDefined();
      expect(fields.qualification).toBeDefined();
      expect(fields.consentAccepted).toBeDefined();
    }
  });
});

describe("submitApplicationSchema & resumeUploadRequestSchema", () => {
  it("requires resumePath and valid jobId", () => {
    const res = submitApplicationSchema.safeParse({
      jobId: VALID_JOB_ID,
      fullName: "Priya Nair",
      phone: "+91 98765 43210",
      email: "priya@example.com",
      domainId: VALID_DOMAIN_ID,
      experienceYears: 2,
      qualification: "MCA",
      consentAccepted: true,
      resumePath: "",
    });
    expect(res.success).toBe(false);
  });

  it("enforces resume file extension, MIME type, and 5 MB cap", () => {
    expect(
      resumeUploadRequestSchema.safeParse({
        fileName: "resume.pdf",
        fileType: "application/pdf",
        fileSize: 1024,
      }).success
    ).toBe(true);

    expect(
      resumeUploadRequestSchema.safeParse({
        fileName: "malware.exe",
        fileType: "application/octet-stream",
        fileSize: 1024,
      }).success
    ).toBe(false);

    expect(
      resumeUploadRequestSchema.safeParse({
        fileName: "resume.pdf",
        fileType: "application/pdf",
        fileSize: MAX_RESUME_BYTES + 1,
      }).success
    ).toBe(false);
  });
});
