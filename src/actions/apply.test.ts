// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetMemoryRateLimiterForTests } from "@/lib/security/rate-limit";

const VALID_JOB_ID = "22222222-2222-4222-8222-222222222222";
const VALID_DOMAIN_ID = "11111111-1111-4111-8111-111111111111";
const VERIFIED_USER_ID = "33333333-3333-4333-8333-333333333333";
const GUEST_PATH =
  "guest-44444444-4444-4444-8444-444444444444/55555555-5555-4555-8555-555555555555.pdf";

const mockSendMail = vi
  .fn()
  .mockResolvedValue({ sent: true, provider: "smtp" });
const mockVerifyTurnstile = vi.fn().mockResolvedValue({ success: true });
const mockGetUser = vi.fn();
const mockRevalidatePath = vi.fn();

vi.mock("server-only", () => ({}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("@/lib/security/audit", () => ({
  recordAuditLog: vi.fn().mockResolvedValue(undefined),
}));

const mockStorageRemove = vi.fn().mockResolvedValue({ error: null });
const mockStorageCopy = vi.fn().mockResolvedValue({ error: null });
const mockStorageCreateSignedUploadUrl = vi.fn().mockResolvedValue({
  data: { signedUrl: "https://storage.example/upload", token: "tok" },
  error: null,
});
const mockStorageDownload = vi.fn();

let mockJobRow: Record<string, unknown> | null = null;
let mockDomainRow: Record<string, unknown> | null = null;
let mockProfileRow: Record<string, unknown> | null = null;
let mockInsertResult: {
  data: { id: string } | null;
  error: { code?: string } | null;
} = {
  data: { id: "app-123" },
  error: null,
};
let lastInsertedPayload: Record<string, unknown> | null = null;

vi.mock("@/lib/security/origin", () => ({
  assertSameOrigin: vi.fn().mockResolvedValue(undefined),
  getClientIp: vi.fn().mockResolvedValue("203.0.113.10"),
}));

vi.mock("@/lib/security/turnstile", () => ({
  verifyTurnstileToken: (...args: unknown[]) => mockVerifyTurnstile(...args),
}));

vi.mock("@/lib/email/mailer", () => ({
  sendApplicationConfirmationEmail: (...args: unknown[]) =>
    mockSendMail(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn().mockResolvedValue({
    auth: {
      getUser: () => mockGetUser(),
    },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: vi.fn(() => ({
    storage: {
      from: () => ({
        createSignedUploadUrl: mockStorageCreateSignedUploadUrl,
        download: mockStorageDownload,
        remove: mockStorageRemove,
        copy: mockStorageCopy,
      }),
    },
    from: (table: string) => {
      if (table === "jobs") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: mockJobRow, error: null }),
            }),
          }),
        };
      }
      if (table === "domains") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: mockDomainRow, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: mockProfileRow, error: null }),
            }),
          }),
        };
      }
      if (table === "applications") {
        return {
          insert: (payload: Record<string, unknown>) => {
            lastInsertedPayload = payload;
            return {
              select: () => ({
                single: async () => mockInsertResult,
              }),
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  })),
}));

import {
  createApplicationUploadUrlAction,
  submitApplicationAction,
} from "@/actions/apply";

function makePdfBlob(): Blob {
  const bytes = new Uint8Array([
    0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34,
  ]);
  return new Blob([bytes], { type: "application/pdf" });
}

describe("apply server actions", () => {
  beforeEach(() => {
    resetMemoryRateLimiterForTests();
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null } });
    mockJobRow = {
      id: VALID_JOB_ID,
      title: "Senior Full-Stack Engineer",
      slug: "senior-full-stack-engineer",
      status: "published",
      closing_date: "2099-12-31",
    };
    mockDomainRow = { id: VALID_DOMAIN_ID, is_active: true };
    mockProfileRow = null;
    mockInsertResult = { data: { id: "app-123" }, error: null };
    lastInsertedPayload = null;
    mockStorageDownload.mockResolvedValue({ data: makePdfBlob(), error: null });
  });

  it("creates guest signed upload URL with guest- prefix", async () => {
    const res = await createApplicationUploadUrlAction({
      fileName: "my-cv.pdf",
      fileType: "application/pdf",
      fileSize: 2048,
    });

    expect(res.ok).toBe(true);
    expect(res.path).toMatch(/^guest-[0-9a-f-]+\/[0-9a-f-]+\.pdf$/);
  });

  it("creates verified user signed upload URL under user.id folder", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: VERIFIED_USER_ID,
          email_confirmed_at: "2026-12-01T00:00:00Z",
        },
      },
    });

    const res = await createApplicationUploadUrlAction({
      fileName: "my-cv.docx",
      fileType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      fileSize: 4096,
    });

    expect(res.ok).toBe(true);
    expect(res.path).toMatch(
      new RegExp(`^${VERIFIED_USER_ID}/[0-9a-f-]+\\.docx$`)
    );
  });

  it("submits guest application, records consent_at, and sends confirmation email", async () => {
    const res = await submitApplicationAction({
      jobId: VALID_JOB_ID,
      fullName: "Priya Nair",
      phone: "+91 98765 43210",
      email: "Priya@Example.com",
      domainId: VALID_DOMAIN_ID,
      expectedSalary: 1200000,
      salaryCurrency: "INR",
      salaryPeriod: "year",
      experienceYears: 4,
      qualification: "B.Tech",
      consentAccepted: true,
      resumePath: GUEST_PATH,
      resumeSource: "upload",
      turnstileToken: "tok",
    });

    expect(res.ok).toBe(true);
    expect(res.applicationId).toBe("app-123");
    expect(res.isVerifiedUser).toBe(false);
    expect(lastInsertedPayload?.user_id).toBeNull();
    expect(lastInsertedPayload?.email).toBe("priya@example.com");
    expect(lastInsertedPayload?.consent_at).toBeTruthy();
    expect(mockSendMail).toHaveBeenCalledTimes(1);
  });

  it("rejects disguised executable resume by magic bytes and deletes it", async () => {
    const exeBytes = new Uint8Array([
      0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00,
    ]);
    mockStorageDownload.mockResolvedValue({
      data: new Blob([exeBytes], { type: "application/pdf" }),
      error: null,
    });

    const res = await submitApplicationAction({
      jobId: VALID_JOB_ID,
      fullName: "Priya Nair",
      phone: "+91 98765 43210",
      email: "priya@example.com",
      domainId: VALID_DOMAIN_ID,
      experienceYears: 4,
      qualification: "B.Tech",
      consentAccepted: true,
      resumePath: GUEST_PATH,
      resumeSource: "upload",
    });

    expect(res.ok).toBe(false);
    expect(res.message).toContain("valid PDF, DOC, or DOCX");
    expect(mockStorageRemove).toHaveBeenCalledWith([GUEST_PATH]);
  });

  it("rejects expired closing date jobs and cleans up uploaded resume", async () => {
    mockJobRow = {
      id: VALID_JOB_ID,
      title: "Expired Role",
      slug: "expired-role",
      status: "published",
      closing_date: "2020-01-01",
    };

    const res = await submitApplicationAction({
      jobId: VALID_JOB_ID,
      fullName: "Priya Nair",
      phone: "+91 98765 43210",
      email: "priya@example.com",
      domainId: VALID_DOMAIN_ID,
      experienceYears: 4,
      qualification: "B.Tech",
      consentAccepted: true,
      resumePath: GUEST_PATH,
      resumeSource: "upload",
    });

    expect(res.ok).toBe(false);
    expect(res.message).toContain("closed");
    expect(mockStorageRemove).toHaveBeenCalledWith([GUEST_PATH]);
  });

  it("handles 23505 duplicate application gracefully and removes orphan upload", async () => {
    mockInsertResult = { data: null, error: { code: "23505" } };

    const res = await submitApplicationAction({
      jobId: VALID_JOB_ID,
      fullName: "Priya Nair",
      phone: "+91 98765 43210",
      email: "priya@example.com",
      domainId: VALID_DOMAIN_ID,
      experienceYears: 4,
      qualification: "B.Tech",
      consentAccepted: true,
      resumePath: GUEST_PATH,
      resumeSource: "upload",
    });

    expect(res.ok).toBe(false);
    expect(res.duplicate).toBe(true);
    expect(res.message).toContain("already applied");
    expect(mockStorageRemove).toHaveBeenCalledWith([GUEST_PATH]);
  });

  it("copies stored profile resume and links user_id for verified candidates", async () => {
    const profileResumePath = `${VERIFIED_USER_ID}/saved-resume.pdf`;
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: VERIFIED_USER_ID,
          email_confirmed_at: "2026-12-01T00:00:00Z",
        },
      },
    });
    mockProfileRow = { resume_path: profileResumePath };

    const res = await submitApplicationAction({
      jobId: VALID_JOB_ID,
      fullName: "Priya Nair",
      phone: "+91 98765 43210",
      email: "priya@example.com",
      domainId: VALID_DOMAIN_ID,
      experienceYears: 4,
      qualification: "B.Tech",
      consentAccepted: true,
      resumePath: profileResumePath,
      resumeSource: "profile",
    });

    expect(res.ok).toBe(true);
    expect(res.isVerifiedUser).toBe(true);
    expect(mockStorageCopy).toHaveBeenCalledTimes(1);
    expect(lastInsertedPayload?.user_id).toBe(VERIFIED_USER_ID);
  });
});
