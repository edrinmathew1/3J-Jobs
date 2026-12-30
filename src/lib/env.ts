import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("3J Infotech Careers"),
  NEXT_PUBLIC_SITE_HOST: z
    .string()
    .min(1)
    .default("jobs.3jinfotechsolutions.com"),
  NEXT_PUBLIC_CRM_HOST: z
    .string()
    .min(1)
    .default("crm.3jinfotechsolutions.com"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().optional(),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(1).optional(),
});

const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  SUPABASE_DB_URL: z.string().min(1).optional(),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z.enum(["true", "false"]).default("false"),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).optional(),
  MAIL_WEBHOOK_URL: z.string().url().optional(),
  MAIL_WEBHOOK_SECRET: z.string().min(1).optional(),
  TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
  SENTRY_DSN: z.string().optional(),
  REJECTED_RETENTION_MONTHS: z.coerce.number().int().min(1).max(60).default(12),
  CRON_SECRET: z.string().min(1).optional(),
  REVALIDATE_SECRET: z.string().min(1).optional(),
  VAPID_PRIVATE_KEY: z.string().min(1).optional(),
  VAPID_SUBJECT: z
    .string()
    .min(1)
    .default("mailto:careers@3jinfotechsolutions.com"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

/** Parse public NEXT_PUBLIC_* environment variables safely on client or server. */
export function getPublicEnv(
  source: Record<string, string | undefined> = {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_SITE_HOST: process.env.NEXT_PUBLIC_SITE_HOST,
    NEXT_PUBLIC_CRM_HOST: process.env.NEXT_PUBLIC_CRM_HOST,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  }
): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_APP_URL: source.NEXT_PUBLIC_APP_URL || undefined,
    NEXT_PUBLIC_APP_NAME: source.NEXT_PUBLIC_APP_NAME || undefined,
    NEXT_PUBLIC_SITE_HOST: source.NEXT_PUBLIC_SITE_HOST || undefined,
    NEXT_PUBLIC_CRM_HOST: source.NEXT_PUBLIC_CRM_HOST || undefined,
    NEXT_PUBLIC_SUPABASE_URL: source.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      source.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY:
      source.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined,
    NEXT_PUBLIC_SENTRY_DSN: source.NEXT_PUBLIC_SENTRY_DSN || undefined,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY:
      source.NEXT_PUBLIC_VAPID_PUBLIC_KEY || undefined,
  });
}

/** Parse server-only + public environment variables. Throws if called in a browser context. */
export function getServerEnv(
  source: Record<string, string | undefined> = process.env
): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must never be called in client code.");
  }

  return serverEnvSchema.parse({
    NEXT_PUBLIC_APP_URL: source.NEXT_PUBLIC_APP_URL || undefined,
    NEXT_PUBLIC_APP_NAME: source.NEXT_PUBLIC_APP_NAME || undefined,
    NEXT_PUBLIC_SITE_HOST: source.NEXT_PUBLIC_SITE_HOST || undefined,
    NEXT_PUBLIC_CRM_HOST: source.NEXT_PUBLIC_CRM_HOST || undefined,
    NEXT_PUBLIC_SUPABASE_URL: source.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      source.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY:
      source.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined,
    NEXT_PUBLIC_SENTRY_DSN: source.NEXT_PUBLIC_SENTRY_DSN || undefined,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY:
      source.NEXT_PUBLIC_VAPID_PUBLIC_KEY || undefined,
    SUPABASE_SERVICE_ROLE_KEY: source.SUPABASE_SERVICE_ROLE_KEY || undefined,
    SUPABASE_DB_URL: source.SUPABASE_DB_URL || undefined,
    SMTP_HOST: source.SMTP_HOST || undefined,
    SMTP_PORT: source.SMTP_PORT || undefined,
    SMTP_SECURE: source.SMTP_SECURE || undefined,
    SMTP_USER: source.SMTP_USER || undefined,
    SMTP_PASS: source.SMTP_PASS || undefined,
    EMAIL_FROM: source.EMAIL_FROM || undefined,
    MAIL_WEBHOOK_URL: source.MAIL_WEBHOOK_URL || undefined,
    MAIL_WEBHOOK_SECRET: source.MAIL_WEBHOOK_SECRET || undefined,
    TURNSTILE_SECRET_KEY: source.TURNSTILE_SECRET_KEY || undefined,
    UPSTASH_REDIS_REST_URL: source.UPSTASH_REDIS_REST_URL || undefined,
    UPSTASH_REDIS_REST_TOKEN: source.UPSTASH_REDIS_REST_TOKEN || undefined,
    SENTRY_DSN: source.SENTRY_DSN || undefined,
    REJECTED_RETENTION_MONTHS: source.REJECTED_RETENTION_MONTHS || undefined,
    CRON_SECRET: source.CRON_SECRET || undefined,
    REVALIDATE_SECRET: source.REVALIDATE_SECRET || undefined,
    VAPID_PRIVATE_KEY: source.VAPID_PRIVATE_KEY || undefined,
    VAPID_SUBJECT: source.VAPID_SUBJECT || undefined,
  });
}
