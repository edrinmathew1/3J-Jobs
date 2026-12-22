# 3J Infotech Solutions — Job Portal, Admin CRM & Installable PWA

Production-grade Careers Portal (`jobs.3jinfotechsolutions.com`), Internal Talent CRM (`crm.3jinfotechsolutions.com`), and installable Progressive Web App built with **Next.js 15 App Router**, **TypeScript (strict)**, **Tailwind CSS v4**, **Supabase (Postgres, Auth, Storage, Realtime)**, **Serwist**, and **Zod**.

## Architecture & Subdomain Routing

A single Next.js 15 codebase serves both domains with strict host-based routing in [src/middleware.ts](src/middleware.ts) (`resolveHostRouting`):

- **Public Website (`jobs.3jinfotechsolutions.com`)**:
  - Careers home (`/`), searchable & paginated openings (`/jobs`), SSR job detail pages with sanitized JD HTML and schema.org `JobPosting` JSON-LD (`/jobs/[slug]`).
  - Guest & candidate application flow (`/jobs/[slug]/apply`) with logged-in profile/resume autofill, signed-URL upload + server-side magic-byte inspection, `localStorage` draft autosave, Cloudflare Turnstile, Upstash/memory rate limiting, and Nodemailer / webhook confirmation emails.
  - Candidate authentication & self-service (`/login`, `/signup`, `/verify`, `/forgot-password`, `/reset-password`, `/account`, `/my-applications`) with post-verification guest application linking and DPDP Act 2023 export & permanent account/resume deletion.
  - Installable PWA (`src/app/manifest.ts`, Serwist `src/app/sw.ts`, `/offline`, `InstallButton`, `IOSInstallModal`) with strict network-only exclusions for `/admin`, `/account`, `/my-applications`, `/auth`, `/api`, `/jobs/*/apply`, and signed URLs.
  - Direct `/admin*` access on the public host returns `404`.

- **Internal Admin CRM (`crm.3jinfotechsolutions.com`)**:
  - Root rewrites internally to `/admin`.
  - Dashboard KPIs, SVG trend charts, and Kanban pipeline board (`/admin`), Jobs CRUD with `RichTextEditor` & instant `revalidateTag`/`revalidatePath` public updates (`/admin/jobs`), Applicants workspace + detail drawer + 60-second signed resume downloads + formula-safe CSV export (`/admin/applicants`), Domains (`/admin/domains`), Admin-only Staff & Roles (`/admin/staff`), Admin-only Audit Log (`/admin/audit`), and Staff Profile & TOTP 2FA Management (`/admin/profile`).
  - Changes in CRM immediately invalidate public job caches (`/`, `/jobs`, `/jobs/[slug]`, `/jobs/[slug]/apply`), while submitted candidate applications invalidate CRM views and trigger Supabase Realtime refreshes.

## Prerequisites

- Node.js 22+ and `npm`
- Supabase project (Postgres 15+, Auth with TOTP MFA enabled, Storage, Realtime)
- Cloudflare Turnstile keys & Upstash Redis REST credentials for production
- Nodemailer SMTP credentials (`SMTP_*`) or PHP mailer webhook (`MAIL_WEBHOOK_URL`)

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables:

   ```bash
   cp .env.example .env.local
   ```

   Never commit `.env.local` or expose `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`.

3. Apply database migrations & baseline seed:

   ```bash
   npm run db:setup
   ```

   Migrations in `supabase/migrations/`:
   - `202612210001_initial_schema.sql`: Core tables, full-text `search_vector`, immutable `audit_log` trigger, Realtime publication.
   - `202612210002_rls_and_helpers.sql`: Default-deny RLS on all tables, `is_staff()`, `staff_role()`.
   - `202612210003_storage_resumes.sql`: Private `resumes` bucket (`5 MB`, PDF/DOC/DOCX) + storage RLS policies.
   - `202612210004_performance_and_security_hardening.sql`: Sorted CRM indexes and `get_application_counts_by_job()` RPC.

4. Bootstrap the initial `super_admin`:
   Create the user in Supabase Auth and insert `(user_id, role = 'super_admin', is_active = true)` in `public.staff`. On first login to `/admin`, complete TOTP enrollment at `/admin/2fa`.

5. Start development server:

   ```bash
   npm run dev
   ```

## Scripts & Verification

- `npm run format:check` — Prettier formatting check
- `npm run lint` — ESLint checks
- `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`)
- `npm test` — Vitest unit & component suite
- `npm run test:rls` — Live Supabase RLS integration tests (`SUPABASE_DB_URL` / `.env.local` required)
- `npm run test:e2e` — Playwright Chromium E2E tests (`npx playwright install chromium` first)
- `npm run build` — Production build (including Serwist service worker generation)

## Vercel Production Deployment

1. Connect `main` in Vercel and attach both custom domains (`jobs.3jinfotechsolutions.com` and `crm.3jinfotechsolutions.com`).
2. Configure production environment variables from `.env.example` (separate keys from dev/staging).
3. Schedule daily execution of `POST https://crm.3jinfotechsolutions.com/api/cron/retention` (`Authorization: Bearer <CRON_SECRET>`).
4. Review [docs/PRODUCTION-RUNBOOK.md](docs/PRODUCTION-RUNBOOK.md) and [docs/LAUNCH-RUNBOOK.md](docs/LAUNCH-RUNBOOK.md) before production cutover.
