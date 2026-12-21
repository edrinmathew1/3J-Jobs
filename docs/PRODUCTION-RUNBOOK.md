# 3J Infotech Solutions — Production Operations Runbook

## 1. Pre-Launch Verification Checklist

- [ ] Dedicated **production** Supabase project created with `npm run db:setup` executed against production `SUPABASE_DB_URL`.
- [ ] Verify Supabase **Auth -> Multi-Factor Authentication -> TOTP** is enabled in the dashboard.
- [ ] Verify `resumes` storage bucket has `public = false`, `file_size_limit = 5242880`, and allowed MIME types restricted to PDF, DOC, DOCX.
- [ ] Production environment variables verified on Vercel:
  - `NEXT_PUBLIC_SITE_HOST=jobs.3jinfotechsolutions.com`
  - `NEXT_PUBLIC_CRM_HOST=crm.3jinfotechsolutions.com`
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (never `NEXT_PUBLIC_`)
  - `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (distributed rate limiting active)
  - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY` (non-test keys)
  - Strong random `CRON_SECRET` and `REVALIDATE_SECRET` (`openssl rand -hex 32`)
- [ ] Initial `super_admin` seeded in `public.staff` and verified through `/admin/login` + `/admin/2fa` TOTP enrollment.
- [ ] `npm run format:check && npm run lint && npm run typecheck && npm test && npm run test:rls && npm run build` all pass on the release commit.

## 2. Backup & Restore Procedures

### Supabase Postgres Database

- Enable **Daily Automated Backups** (or Point-in-Time Recovery / PITR on Supabase Pro).
- **On-demand logical backup** (run before major schema changes):
  ```bash
  pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-privileges -f 3j-jobs-backup-$(date +%F).dump
  ```
- **Restore**:
  1. Put Vercel deployment into maintenance or pause mutating cron jobs.
  2. Restore via Supabase Dashboard PITR / Backup Restore, or `pg_restore` into a clean target database.
  3. Re-run `npm run test:rls` against staging/target before pointing production DNS/Vercel traffic.

### Private `resumes` Storage Bucket

- Object paths in `storage.objects` (`{user_or_guest_id}/{uuid}.{ext}`) must match `profiles.resume_path` and `applications.resume_path`.
- Always synchronize database backup timestamps closely with object storage retention policies so application records do not point to missing files.

## 3. TOTP 2FA Recovery & Staff Offboarding

- **Offboard staff immediately**: An `admin` or `super_admin` goes to `/admin/staff` and toggles the user to `Deactivated` (`is_active = false`). Both `middleware.ts`, `requireActiveStaff()`, and Postgres RLS (`is_staff()`) immediately revoke access across all sessions.
- **Reset lost staff authenticator device**:
  1. Verify the staff member's identity out-of-band.
  2. Using Supabase Auth Admin API or Dashboard (`Authentication -> Users -> MFA Factors`), unenroll the lost TOTP factor.
  3. Next login will automatically route the `admin`/`super_admin` through `/admin/2fa` to enroll a new TOTP device.

## 4. DPDP Act 2023 Retention Purge Job

- Endpoint: `POST /api/cron/retention`
- Header: `Authorization: Bearer <CRON_SECRET>`
- Behavior: Deletes up to 500 `rejected` applications older than `REJECTED_RETENTION_MONTHS` (default `12`) and removes their private resume files from the `resumes` bucket, recording a `dpdp_retention_purge` audit event.
- Manual dry/live check: Inspect `audit_log` under `/admin/audit` (`entity = applications`, `action = dpdp_retention_purge`).

## 5. Secret Rotation

1. Rotate `CRON_SECRET`, `REVALIDATE_SECRET`, `SMTP_PASS`, or `UPSTASH_REDIS_REST_TOKEN` in Vercel env vars and redeploy.
2. If `SUPABASE_SERVICE_ROLE_KEY` is suspected compromised:
   - Rotate the service role key immediately in Supabase Project Settings -> API.
   - Update `SUPABASE_SERVICE_ROLE_KEY` in Vercel and redeploy immediately.
   - Review `/admin/audit` for unexpected `staff_updated`, `applicants_exported_csv`, or `resume_downloaded` entries.
