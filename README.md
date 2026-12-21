# 3J Infotech Solutions — Job Portal & Admin CRM

Production-grade Careers Portal (`jobs.3jinfotechsolutions.com`) and Internal Talent CRM (`crm.3jinfotechsolutions.com`) built with **Next.js 15 App Router**, **TypeScript (strict)**, **Tailwind CSS v4**, **Supabase (Postgres, Auth, Storage, Realtime)**, and **Zod**.

## Architecture & Subdomain Routing

The repository runs as a single Next.js application with host-based routing enforced in [src/middleware.ts](src/middleware.ts) (`resolveHostRouting`):

- **Public Website (`jobs.3jinfotechsolutions.com`)**: Careers home (`/`), searchable & paginated openings (`/jobs`), SSR job descriptions with schema.org `JobPosting` JSON-LD (`/jobs/[slug]`), candidate authentication (`/login`, `/signup`, `/verify`, `/forgot-password`, `/reset-password`), and candidate workspace (`/account`, `/my-applications`). Direct `/admin*` access on the public host returns `404`.
- **Internal Admin CRM (`crm.3jinfotechsolutions.com`)**: Root rewrites internally to `/admin`. Includes Dashboard KPIs/charts/Kanban board (`/admin`), Jobs CRUD with rich-text sanitization & instant public cache invalidation (`/admin/jobs`), Applicants workspace + drawer + signed 60-second resumes + formula-safe CSV export (`/admin/applicants`), Domains (`/admin/domains`), Admin-only Staff & Roles (`/admin/staff`), Admin-only Audit Log (`/admin/audit`), and Staff Profile & TOTP 2FA Management (`/admin/profile`).
- **Branch Workflow**:
  - `main`: Shared release baseline
  - `website`: Public portal, candidate applications, PWA (`docs/WEBSITE-HANDOFF-GUIDE.md`)
  - `crm`: Admin CRM, staff authentication/2FA, hardening & launch prep

## Prerequisites

- Node.js 22+
- Supabase project (Postgres 15+, Auth with TOTP MFA enabled, Storage, Realtime)
- Cloudflare Turnstile keys (optional in local dev; recommended in production)
- Upstash Redis REST credentials (recommended for distributed rate limiting in production)

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables:

   ```bash
   cp .env.example .env.local
   ```

   Populate Supabase credentials, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL` (Session Pooler URI for migrations/RLS tests), `CRON_SECRET`, and `REVALIDATE_SECRET`. Never commit `.env.local` or expose `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`.

3. Apply database migrations & baseline seed:

   ```bash
   npm run db:setup
   ```

   Migrations live in `supabase/migrations/`:
   - `202612210001_initial_schema.sql`: Core schema, constraints, full-text `search_vector`, immutable `audit_log` trigger, Realtime publication.
   - `202612210002_rls_and_helpers.sql`: Strict RLS on all tables, `is_staff()`, `staff_role()`.
   - `202612210003_storage_resumes.sql`: Private `resumes` bucket (`5 MB`, PDF/DOC/DOCX MIME restriction) + storage RLS policies.
   - `202612210004_performance_and_security_hardening.sql`: Sorted CRM indexes and `get_application_counts_by_job()` RPC.

4. Bootstrap the first `super_admin` staff account:
   Create the user in Supabase Auth (or let them sign up), then insert a row into `public.staff` (`user_id`, `role = 'super_admin'`, `is_active = true`). On first login to `/admin`, the admin will be prompted to enroll a TOTP authenticator at `/admin/2fa`.

5. Start development server:

   ```bash
   npm run dev
   ```

## Scripts & Verification

- `npm run format:check` — Check Prettier formatting
- `npm run lint` — ESLint checks
- `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`)
- `npm test` — Vitest unit & component suite
- `npm run test:rls` — Live Supabase RLS integration tests (`SUPABASE_DB_URL` / `.env.local` required)
- `npm run test:e2e` — Playwright E2E checks (ensure Chromium is installed via `npx playwright install chromium`)
- `npm run build` — Production Next.js build

## Security Controls Summary

- **Default-deny RLS** enabled on every table (`domains`, `staff`, `profiles`, `jobs`, `applications`, `application_notes`, `audit_log`) and private `resumes` bucket.
- **Role + AAL2 enforcement** in `middleware.ts`, `requireActiveStaff()` (cached per request with React `cache()`), every Server Action, and CRM Route Handlers.
- **Nonce-based CSP & Defense Headers** generated per request in `src/middleware.ts` (`frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS in production).
- **Sanitization**: Rich-text JD HTML sanitized via `sanitize-html` allow-list on save, client preview, and public render; CSV exports neutralize spreadsheet formulas (`=`, `+`, `-`, `@`, tab, CR, including leading whitespace); ILIKE/PostgREST filters escaped against wildcards and operators.
- **India DPDP Act 2023**: Consent timestamp stored per signup/application, candidate self-service export & deletion (anonymizing applications and purging storage objects), and `POST /api/cron/retention` purging rejected records + resumes after `REJECTED_RETENTION_MONTHS`.

## Vercel Production Deployment

1. Import the repository into Vercel and attach both custom domains (`jobs.3jinfotechsolutions.com` and `crm.3jinfotechsolutions.com`).
2. Set all production environment variables from `.env.example` (use separate Supabase project keys from staging/dev).
3. Configure a scheduled trigger (Vercel Cron or GitHub Action) calling `POST https://crm.3jinfotechsolutions.com/api/cron/retention` daily with `Authorization: Bearer <CRON_SECRET>`.
4. See [docs/PRODUCTION-RUNBOOK.md](docs/PRODUCTION-RUNBOOK.md) for operations, key rotation, and backup/restore procedures.
