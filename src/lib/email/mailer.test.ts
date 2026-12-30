// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { sendMailMock, createTransportMock } = vi.hoisted(() => {
  const sendMail = vi.fn(async () => ({ messageId: "msg-1" }));
  const createTransport = vi.fn(() => ({ sendMail }));
  return { sendMailMock: sendMail, createTransportMock: createTransport };
});

vi.mock("nodemailer", () => ({
  default: {
    createTransport: createTransportMock,
  },
}));

import {
  hasCustomMailTransport,
  sendPasswordResetEmail,
  sendStaffInviteEmail,
  sendVerificationEmail,
} from "./mailer";

describe("mailer Nodemailer SMTP transport", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    sendMailMock.mockClear();
    createTransportMock.mockClear();
  });

  it("treats placeholder smtp.example.com as unconfigured", () => {
    process.env.SMTP_HOST = "smtp.example.com";
    delete process.env.MAIL_WEBHOOK_URL;
    expect(hasCustomMailTransport()).toBe(false);
  });

  it("sends verification, password reset, and staff invite emails via Nodemailer when SMTP is configured", async () => {
    process.env.SMTP_HOST = "smtp.gmail.com";
    process.env.SMTP_PORT = "465";
    process.env.SMTP_SECURE = "false";
    process.env.SMTP_USER = "noreply@3jinfotechsolutions.com";
    process.env.SMTP_PASS = "app-password";
    delete process.env.MAIL_WEBHOOK_URL;

    expect(hasCustomMailTransport()).toBe(true);

    const resetRes = await sendPasswordResetEmail({
      to: "candidate@example.com",
      resetUrl:
        "https://jobs.3jinfotechsolutions.com/auth/callback?token_hash=abc",
    });
    expect(resetRes).toEqual({ sent: true, provider: "smtp" });

    const verifyRes = await sendVerificationEmail({
      to: "candidate@example.com",
      fullName: "Ananya",
      verifyUrl:
        "https://jobs.3jinfotechsolutions.com/auth/callback?token_hash=def",
    });
    expect(verifyRes).toEqual({ sent: true, provider: "smtp" });

    const inviteRes = await sendStaffInviteEmail({
      to: "recruiter@3jinfotechsolutions.com",
      role: "recruiter",
      inviteUrl:
        "https://jobs.3jinfotechsolutions.com/auth/callback?token_hash=ghi",
    });
    expect(inviteRes).toEqual({ sent: true, provider: "smtp" });

    expect(createTransportMock).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
      })
    );
    expect(sendMailMock).toHaveBeenCalledTimes(3);
  });
});
