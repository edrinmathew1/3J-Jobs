# 3J Infotech Solutions — Careers Website & Job Portal

Production job portal and installable Progressive Web App (PWA) for **3J Infotech Solutions** (`jobs.3jinfotechsolutions.com`).

> **Note:** The Admin CRM (`crm.3jinfotechsolutions.com`) is built on the separate `crm` branch and shares the same Supabase database schema and RLS policies. Never add Staff/Admin/CRM links to the public website.

## Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript strict mode)
- **Styling:** Tailwind CSS v4 + shadcn/ui primitives (zero-network system font stack, Light & Dark modes)
- **Backend / Database:** Supabase (PostgreSQL, Auth, private Storage bucket `resumes`, RLS)
- **Forms & Validation:** React Hook Form + Zod + `libphonenumber-js`
- **Email:** Nodemailer (SMTP) or optional PHP mailer webhook (`MAIL_WEBHOOK_URL`)
- **Bot Protection:** Cloudflare Turnstile
- **Rate Limiting:** Upstash Redis REST API (in-memory fallback in local dev)
- **PWA:** Serwist (`@serwist/next`) + Web App Manifest + offline fallback
- **Testing:** Vitest (unit + RLS integration) + Playwright (E2E)
- **Package Manager:** `npm` (committed `package-lock.json`)

## Local Development Setup

### 1. Prerequisites

- Node.js 20+ and `npm`
- A **development** Supabase project (separate from staging and production)

### 2. Install Dependencies

```bash
npm ci
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your development keys:

```bash
cp .env.example .env.local
```

Never commit `.env.local` or place real secrets in `.env.example`.

Key variables:

- `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_HOST`, `NEXT_PUBLIC_CRM_HOST`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` _(server-only, never expose to client)_
- `SUPABASE_DB_URL` _(local migrations, seed scripts, and RLS tests only)_
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` _(or `MAIL_WEBHOOK_URL` + `MAIL_WEBHOOK_SECRET`)_
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` _(optional)_
- `REJECTED_RETENTION_MONTHS`, `CRON_SECRET`, `REVALIDATE_SECRET`

### 4. Database Migrations & Seed Data

```bash
# Apply schema, RLS policies, and private resumes bucket
npm run db:migrate

# Seed domains and base sample jobs
npm run db:seed

# Seed development-only mock job listings (prefixed with 'mock-')
npm run db:seed:mock

# Remove development-only mock job listings before staging/production
npm run db:unseed:mock
```

> Both `db:seed:mock` and `db:unseed:mock` refuse to run when `NODE_ENV=production`.

### 5. Run the App

```bash
# Development server
npm run dev

# Production build & start (required to test Serwist service worker)
npm run build
npm run start
```

## Available Scripts & Tests

```bash
npm run lint           # ESLint checks
npm run typecheck      # TypeScript strict check (tsc --noEmit)
npm test               # Vitest unit & component tests
npm run test:rls       # Live Supabase RLS integration tests
npm run test:e2e       # Playwright E2E suite (guest apply, autofill, PWA, headers/a11y)
npm run build          # Next.js production build + Serwist service worker bundle
```

## PWA & Offline Caching Rules

The service worker (`src/app/sw.ts`, rules in `src/lib/pwa/cache-rules.ts`) enforces strict caching boundaries:

- **Cached:** static build assets, icons/screenshots, manifest, `/offline`, and public job pages (`/`, `/jobs`, `/jobs/[slug]`).
- **Never cached (`NetworkOnly`):** `/admin/*`, `/account/*`, `/my-applications/*`, `/auth/*`, `/api/*`, `/jobs/*/apply`, and Supabase signed URLs (`storage/v1/object/sign/...`).
- Runtime caches are cleared automatically on candidate sign-out (`SignOutButton`).

## Deployment (Vercel + Supabase)

1. Create separate Supabase and Vercel projects for **staging** and **production**.
2. Run `npm run db:migrate` against the target Supabase project. Do **not** run `db:seed:mock`.
3. Add all production environment variables in Vercel (replace Turnstile test keys `1x000...` with real site/secret keys, configure SMTP or webhook, Upstash Redis, and Sentry).
4. Point `jobs.3jinfotechsolutions.com` to the Vercel deployment and ensure HTTPS is enforced.
5. Verify security headers, PWA installation, and Lighthouse mobile scores after deploy.

See [docs/LAUNCH-RUNBOOK.md](docs/LAUNCH-RUNBOOK.md) for the full launch checklist, backup/restore process, and incident runbook.
