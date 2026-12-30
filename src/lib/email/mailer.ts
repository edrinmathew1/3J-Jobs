import "server-only";
import nodemailer from "nodemailer";
import { getServerEnv } from "@/lib/env";
import { redactEmail } from "@/lib/security/redact";

export interface SendConfirmationEmailInput {
  to: string;
  applicantName: string;
  jobTitle: string;
  jobSlug: string;
  applicationId: string;
}

export interface SendPasswordResetEmailInput {
  to: string;
  resetUrl: string;
}

export interface SendVerificationEmailInput {
  to: string;
  fullName?: string;
  verifyUrl: string;
}

export interface SendStaffInviteEmailInput {
  to: string;
  role: string;
  inviteUrl: string;
}

export interface MailSendResult {
  sent: boolean;
  provider?: "webhook" | "smtp";
  skipped?: boolean;
  error?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Check whether an external SMTP server or mail webhook is configured (outside Supabase built-in email). */
export function hasCustomMailTransport(): boolean {
  const env = getServerEnv();
  if (env.MAIL_WEBHOOK_URL) return true;
  const smtpHost = env.SMTP_HOST?.trim();
  return Boolean(smtpHost && smtpHost !== "smtp.example.com");
}

function renderBrandedEmailHtml(params: {
  appName: string;
  bodyHtml: string;
  footerNote: string;
}): string {
  const safeAppName = escapeHtml(params.appName);
  const safeFooter = escapeHtml(params.footerNote);
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; line-height: 1.6;">
      <div style="background: #1d4ed8; color: #ffffff; padding: 20px 24px; border-radius: 10px 10px 0 0;">
        <h1 style="margin: 0; font-size: 18px; font-weight: 600;">${safeAppName}</h1>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: none; padding: 24px; border-radius: 0 0 10px 10px; background: #ffffff;">
        ${params.bodyHtml}
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">${safeFooter}</p>
      </div>
    </div>
  `.trim();
}

async function dispatchEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<MailSendResult> {
  const env = getServerEnv();
  const appName = env.NEXT_PUBLIC_APP_NAME;
  const from =
    env.EMAIL_FROM ??
    (env.SMTP_USER
      ? `${appName} <${env.SMTP_USER}>`
      : `${appName} <careers@3jinfotechsolutions.com>`);

  if (env.MAIL_WEBHOOK_URL) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (env.MAIL_WEBHOOK_SECRET) {
        headers["X-Webhook-Secret"] = env.MAIL_WEBHOOK_SECRET;
      }

      const res = await fetch(env.MAIL_WEBHOOK_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({
          to: params.to,
          from,
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
        cache: "no-store",
      });

      if (!res.ok) {
        console.warn(
          `[mailer] Webhook delivery failed (${res.status}) for ${redactEmail(params.to)}`
        );
        return {
          sent: false,
          provider: "webhook",
          error: `Webhook returned ${res.status}`,
        };
      }

      return { sent: true, provider: "webhook" };
    } catch {
      console.warn(
        `[mailer] Webhook request error for ${redactEmail(params.to)}`
      );
      return {
        sent: false,
        provider: "webhook",
        error: "Webhook request failed",
      };
    }
  }

  const smtpHost = env.SMTP_HOST?.trim();
  if (!smtpHost || smtpHost === "smtp.example.com") {
    return { sent: false, skipped: true };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE === "true" || env.SMTP_PORT === 465,
      auth:
        env.SMTP_USER && env.SMTP_PASS
          ? {
              user: env.SMTP_USER,
              pass: env.SMTP_PASS,
            }
          : undefined,
    });

    await transporter.sendMail({
      from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    return { sent: true, provider: "smtp" };
  } catch {
    console.warn(`[mailer] SMTP delivery failed for ${redactEmail(params.to)}`);
    return {
      sent: false,
      provider: "smtp",
      error: "SMTP send failed",
    };
  }
}

/**
 * Send application confirmation email via optional PHP mail webhook or Nodemailer SMTP.
 * Redacts PII in logs and never throws to avoid masking successful application inserts.
 */
export async function sendApplicationConfirmationEmail(
  input: SendConfirmationEmailInput
): Promise<MailSendResult> {
  const env = getServerEnv();
  const appName = env.NEXT_PUBLIC_APP_NAME;
  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const jobUrl = `${baseUrl}/jobs/${encodeURIComponent(input.jobSlug)}`;
  const myAppsUrl = `${baseUrl}/my-applications`;

  const subject = `Application received: ${input.jobTitle} — ${appName}`;
  const safeName = escapeHtml(input.applicantName);
  const safeTitle = escapeHtml(input.jobTitle);
  const safeId = escapeHtml(input.applicationId);

  const html = renderBrandedEmailHtml({
    appName,
    bodyHtml: `
      <p style="margin-top: 0;">Hi ${safeName},</p>
      <p>Thank you for applying for <strong>${safeTitle}</strong> at 3J Infotech Solutions. We have received your application and our recruitment team will review it shortly.</p>
      <p style="font-size: 13px; color: #475569; background: #f8fafc; padding: 12px 14px; border-radius: 8px; border: 1px solid #e2e8f0;">
        <strong>Reference ID:</strong> ${safeId}
      </p>
      <p style="margin: 20px 0;">
        <a href="${jobUrl}" style="display: inline-block; background: #1d4ed8; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; font-size: 14px;">View Job Details</a>
      </p>
      <p style="font-size: 13px; color: #475569;">
        If you have a candidate account with this email address, you can track your application status anytime at
        <a href="${myAppsUrl}" style="color: #1d4ed8;">My Applications</a>.
      </p>
    `,
    footerNote: `This is an automated confirmation from ${appName}. Please do not reply directly to this email.`,
  });

  const text = [
    `Hi ${input.applicantName},`,
    "",
    `Thank you for applying for ${input.jobTitle} at 3J Infotech Solutions.`,
    `Reference ID: ${input.applicationId}`,
    `Job link: ${jobUrl}`,
    `Track your applications: ${myAppsUrl}`,
  ].join("\n");

  return dispatchEmail({ to: input.to, subject, html, text });
}

/**
 * Send password recovery email with a verification/reset link via configured Nodemailer/webhook transport.
 */
export async function sendPasswordResetEmail(
  input: SendPasswordResetEmailInput
): Promise<MailSendResult> {
  const appName = getServerEnv().NEXT_PUBLIC_APP_NAME;
  const safeUrl = escapeHtml(input.resetUrl);
  const subject = `Reset your password — ${appName}`;

  const html = renderBrandedEmailHtml({
    appName,
    bodyHtml: `
      <p style="margin-top: 0;">We received a request to reset your password for ${escapeHtml(appName)}.</p>
      <p style="margin: 20px 0;">
        <a href="${safeUrl}" style="display: inline-block; background: #1d4ed8; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; font-size: 14px;">Reset Password</a>
      </p>
      <p style="font-size: 13px; color: #475569;">
        If the button does not open, paste this link into your browser:<br />
        <a href="${safeUrl}" style="color: #1d4ed8; word-break: break-all;">${safeUrl}</a>
      </p>
    `,
    footerNote:
      "If you did not request a password reset, you can safely ignore this email.",
  });

  const text = [
    `Reset your password for ${appName}`,
    "",
    "Open this link to choose a new password:",
    input.resetUrl,
    "",
    "If you did not request this, you can safely ignore this email.",
  ].join("\n");

  return dispatchEmail({ to: input.to, subject, html, text });
}

/**
 * Send account email verification link via configured Nodemailer/webhook transport.
 */
export async function sendVerificationEmail(
  input: SendVerificationEmailInput
): Promise<MailSendResult> {
  const appName = getServerEnv().NEXT_PUBLIC_APP_NAME;
  const greeting = input.fullName?.trim()
    ? `Hi ${escapeHtml(input.fullName.trim())},`
    : "Welcome,";
  const safeUrl = escapeHtml(input.verifyUrl);
  const subject = `Verify your email — ${appName}`;

  const html = renderBrandedEmailHtml({
    appName,
    bodyHtml: `
      <p style="margin-top: 0;">${greeting}</p>
      <p>Please verify your email address to activate your ${escapeHtml(appName)} candidate profile and autofill future applications.</p>
      <p style="margin: 20px 0;">
        <a href="${safeUrl}" style="display: inline-block; background: #1d4ed8; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; font-size: 14px;">Verify Email Address</a>
      </p>
      <p style="font-size: 13px; color: #475569;">
        If the button does not open, paste this link into your browser:<br />
        <a href="${safeUrl}" style="color: #1d4ed8; word-break: break-all;">${safeUrl}</a>
      </p>
    `,
    footerNote:
      "If you did not create an account on 3J Infotech Careers, you can safely ignore this email.",
  });

  const text = [
    input.fullName?.trim() ? `Hi ${input.fullName.trim()},` : "Welcome,",
    "",
    `Verify your email for ${appName}:`,
    input.verifyUrl,
  ].join("\n");

  return dispatchEmail({ to: input.to, subject, html, text });
}

/**
 * Send CRM staff invitation email via configured Nodemailer/webhook transport.
 */
export async function sendStaffInviteEmail(
  input: SendStaffInviteEmailInput
): Promise<MailSendResult> {
  const appName = getServerEnv().NEXT_PUBLIC_APP_NAME;
  const safeRole = escapeHtml(input.role.replace("_", " "));
  const safeUrl = escapeHtml(input.inviteUrl);
  const subject = `You are invited to 3J Infotech Staff CRM — ${appName}`;

  const html = renderBrandedEmailHtml({
    appName,
    bodyHtml: `
      <p style="margin-top: 0;">Hello,</p>
      <p>You have been invited to join the <strong>3J Infotech Recruiting CRM</strong> as <strong style="text-transform: capitalize;">${safeRole}</strong>.</p>
      <p style="margin: 20px 0;">
        <a href="${safeUrl}" style="display: inline-block; background: #1d4ed8; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; font-size: 14px;">Accept Invite &amp; Set Password</a>
      </p>
      <p style="font-size: 13px; color: #475569;">
        If the button does not open, paste this link into your browser:<br />
        <a href="${safeUrl}" style="color: #1d4ed8; word-break: break-all;">${safeUrl}</a>
      </p>
    `,
    footerNote:
      "Staff accounts are invite-only. Admins and Super Admins must enroll TOTP 2FA on first sign-in.",
  });

  const text = [
    "You have been invited to the 3J Infotech Recruiting CRM.",
    `Role: ${input.role}`,
    `Accept invite: ${input.inviteUrl}`,
  ].join("\n");

  return dispatchEmail({ to: input.to, subject, html, text });
}
