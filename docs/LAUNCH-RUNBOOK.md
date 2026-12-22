# 3J Infotech Careers — Launch Runbook & Backup Notes

This document covers production deployment readiness, security verification, backups, monitoring, and incident response for **jobs.3jinfotechsolutions.com** (PRD Phase 8).

---

## 1. Environment Separation & Production Cutover

- Use **separate** Supabase and Vercel projects/keys for **development**, **staging**, and **production**.
- Ensure `.env.example` contains **placeholders only** (run `git checkout -- .env.example` if local credentials were pasted into it).
- Before switching live traffic:
  1. Run `npm run db:unseed:mock` on any non-dev database that received mock listings.
  2. Replace Cloudflare Turnstile test keys (`1x00000000000000000000AA` / `1x0000000000000000000000000000000AA`) with real production keys.
  3. Configure real **Nodemailer SMTP** credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`) or PHP mailer webhook (`MAIL_WEBHOOK_URL`, `MAIL_WEBHOOK_SECRET`).
  4. Configure **Upstash Redis** (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) so rate limiting is shared across serverless instances.
  5. Generate strong random values for `CRON_SECRET` and `REVALIDATE_SECRET`.
  6. Configure `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` (with PII scrubbing enabled).

---

## 2. Pre-Launch Security Checklist (PRD Section 5.10)

- [ ] RLS enabled on all 7 tables and `npm run test:rls` passes as anon, candidate, and staff.
- [ ] Candidate A cannot read Candidate B's profile, applications, or resume.
- [ ] Anon key cannot read `applications`, `staff`, or `audit_log`.
- [ ] `resumes` storage bucket is private; direct unauthenticated URL returns `403`.
- [ ] 2FA (TOTP) enforced for `admin` and `super_admin` on the CRM.
- [ ] Security headers verified on production (`securityheaders.com` or `curl -I`):
  - Nonce-based `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`, no `unsafe-inline` scripts)
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `X-Content-Type-Options: nosniff`
- [ ] No wildcard CORS headers anywhere.
- [ ] Rate limits (`apply:upload`, `apply:submit`, auth) and real Turnstile keys active.
- [ ] Disguised executable / oversized resume upload is rejected by magic-byte and size checks.
- [ ] XSS payloads in `jd_html` are sanitized before render.
- [ ] Service worker (`/sw.js`) never caches `/admin`, `/account`, `/my-applications`, `/auth`, `/api`, `/jobs/*/apply`, or Supabase signed URLs.
- [ ] No Staff, Admin, or CRM links appear on the public website.
- [ ] Branch protection enabled on `main` (PR review required, no direct local prod deploys).
- [ ] `npm audit` and Dependabot enabled in CI.

---

## 3. Backup & Restore Notes

### Automated Backups

- Verify daily automated database backups are enabled in the Supabase dashboard (Production project → Database → Backups).
- Note that database backups cover PostgreSQL tables (`domains`, `staff`, `profiles`, `jobs`, `applications`, `application_notes`, `audit_log`). Configure periodic export/archival of the private `resumes` storage bucket if long-term object recovery is required.

### Quarterly Restore Test

1. Create a temporary staging/restore Supabase project (never test restores on production).
2. Restore the latest daily backup into the temporary project.
3. Verify row counts for `jobs`, `profiles`, `applications`, and `audit_log`.
4. Confirm RLS policies and helper functions (`is_staff()`, `staff_role()`) are intact.
5. Delete the temporary restore project after recording the test date and outcome.

---

## 4. DPDP Act 2023 Data Retention

- Default retention for rejected applicants: `REJECTED_RETENTION_MONTHS=12`.
- Keep the retention notice in `/privacy` aligned with the configured value.
- Candidate self-service deletion (`/account`) permanently deletes personal data and associated resume files from Supabase Storage.
- Application logs and Sentry events must never contain full emails, phone numbers, or resume contents (use `redactEmail` and `redactPhone`).

---

## 5. Key Rotation & Incident Response

### Rotating Secrets

When a team member leaves or a key may be exposed:

1. Rotate `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_DB_URL` in Supabase and update Vercel env vars.
2. Rotate `SMTP_PASS` / `MAIL_WEBHOOK_SECRET`, `TURNSTILE_SECRET_KEY`, `UPSTASH_REDIS_REST_TOKEN`, `CRON_SECRET`, and `REVALIDATE_SECRET`.
3. Trigger a fresh Vercel production deployment so new values take effect immediately.
4. Deactivate departing staff accounts in the CRM (`staff.is_active = false`).

### Monitoring Alerts

Configure alerts for:

- Spikes in 5xx responses or unhandled exceptions (Sentry / Vercel).
- Unusual spikes in failed logins or `submitApplication` rate-limit hits (Upstash / logs).
- Email delivery failures (`[mailer]` warnings in server logs).

---

## 6. Final Device & Lighthouse QA Sign-Off

Run against the **production** build (`npm run build && npm run start` or deployed staging URL):

- [ ] **Lighthouse Mobile 90+** on `/`, `/jobs`, and `/jobs/[slug]`.
- [ ] **LCP < 2.5s** on simulated 4G and **First Load JS < 200 KB** on public routes.
- [ ] **Low-end Android (Chrome):** install via `Download App`, browse cached jobs offline, submit a test application.
- [ ] **iPhone (Safari):** verify `IOSInstallModal` (`Share → Add to Home Screen → Add`) installs standalone app cleanly.
- [ ] **Desktop (Chrome / Edge / Firefox):** verify light & dark modes, keyboard navigation, and `>= 44px` mobile tap targets.
