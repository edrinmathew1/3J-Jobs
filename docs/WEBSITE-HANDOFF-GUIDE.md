# 3J Infotech Careers Website — Developer Handoff & Remaining Phases Guide

**Branch:** `website` (`https://github.com/edrinmathew1/3J-Jobs.git`)  
**Target Domain:** `jobs.3jinfotechsolutions.com` (CRM is built separately on `crm` branch for `crm.3jinfotechsolutions.com`)  
**Reference PRD:** [Job Portal + CRM + PWA PRD, Architecture, Security and Antigravity Prompt.md](../Job%20Portal%20+%20CRM%20+%20PWA%20PRD,%20Architecture,%20Security%20and%20Antigravity%20Prompt.md)  
**UI Design Brief:** [3J-Jobs-Website-UI-Design-Brief.pdf](./3J-Jobs-Website-UI-Design-Brief.pdf)

---

## 1. PRD Cross-Check: Decisions That Override the Original PRD

Before writing code, note these **confirmed architecture decisions** that supersede defaults written in the original PRD:

1. **Email Provider (NO Resend):**
   - Do **not** install or use `resend`.
   - Use **Nodemailer (SMTP)** or the optional **PHP mailer webhook** (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `MAIL_WEBHOOK_URL`, `MAIL_WEBHOOK_SECRET` are already defined in `.env.example` and `src/lib/env.ts`).
2. **Two Separate Subdomains (Single Codebase):**
   - Website sits on `jobs.3jinfotechsolutions.com`.
   - Admin CRM sits on `crm.3jinfotechsolutions.com` (built separately on the `crm` branch).
   - **Never** add any "Staff", "Admin", or "CRM" buttons or links in the website header, footer, or public pages. `src/lib/auth/middleware-logic.ts` already blocks `/admin/*` with `404` on `jobs.3jinfotechsolutions.com`.
3. **Fonts & Low-End Android Performance:**
   - Do **not** use `next/font/google` (keeps builds offline-safe and eliminates external font requests for low-end Android phones). The zero-network system font stack is configured in `src/app/globals.css` and `src/app/layout.tsx`.
4. **Package Manager:**
   - Use **`npm`** (`package-lock.json` is committed). Do not switch to `pnpm` or `yarn`.

---

## 2. What Is Already Built & Verified on `website` Branch

You do **not** need to rebuild these; reuse them directly:

- **Phase 0 (Setup & Theme):** Next.js 15 App Router (`strict: true`, no `any`), Tailwind CSS v4, shadcn/ui primitives (`Button`, `Card`, `Badge`), 3J Blue & White tokens (`globals.css`), ESLint, Prettier, Vitest v5.1.2, GitHub Actions CI.
- **Phase 1 (Database & Security — Shared with CRM):**
  - Migrations in `supabase/migrations/` (`domains`, `staff`, `profiles`, `jobs` with FTS `search_vector`, `applications` with `unique(job_id, lower(email))`, `application_notes`, append-only `audit_log`).
  - Default-deny RLS on all 7 tables + private `resumes` storage bucket (`5 MB` limit, PDF/DOC/DOCX).
  - Live RLS integration tests (`npm run test:rls`) — **7/7 passing**.
- **Phase 2 (Public Website):**
  - Public navbar & footer (`PublicHeader.tsx`, `(public)/layout.tsx`), Home (`/`), Jobs listing (`/jobs` with FTS search, domain/location/work_mode/job_type/experience filters, sort, pagination, `<Suspense>` skeletons), Job detail (`/jobs/[slug]` SSR, `sanitize-html`, conditional `show_salary`, closing-date check, `ShareJobButton`, `JobPosting` JSON-LD), static pages (`/about`, `/contact`, `/privacy`, `/terms`), and placeholder `/jobs/[slug]/apply`.
  - **Cache tags already wired in `src/lib/jobs/queries.ts`:** `"jobs"`, `"domains"`, and `` `job:${slug}` `` (so CRM publishes revalidate public pages automatically).
- **Phase 3 (Auth, Flip UI & Candidate Portal):**
  - Glassmorphic 3D horizontal flip Sign In / Sign Up card (`GlassAuthFlipCard.tsx`) at `/login` and `/signup` (honors `prefers-reduced-motion`).
  - `/forgot-password`, `/reset-password`, `/verify`, `/auth/callback`, Google OAuth button.
  - `src/middleware.ts` protecting `/account/*` and `/my-applications/*` (and `/admin/*`), plus host routing.
  - `/account` profile form, private resume upload/replace with signed URL + **magic-byte verification** (`src/lib/security/resume.ts`), DPDP JSON export & permanent account/resume deletion (`src/actions/profile.ts`), `/my-applications`, and automatic linking of earlier guest applications after email verification (`linkGuestApplicationsForVerifiedUser`).
  - Custom branded loading skeletons and error/404 pages.

---

## 3. Remaining Website Phases for You to Build (on `website` Branch)

### Website Phase 1 (PRD Phase 4) — Job Application Flow (`/jobs/[slug]/apply`)

Replace the placeholder in `src/app/(public)/jobs/[slug]/apply/page.tsx` with the full production flow:

1. **Form & Autofill (`src/components/forms/JobApplicationForm.tsx`):**
   - Use **React Hook Form** + shared **Zod** schema (`src/lib/validation/application.ts`, reusing `phoneSchema`, `emailSchema`, `MAX_RESUME_BYTES` from `src/lib/validation/auth.ts`).
   - Required/optional fields per PRD:
     - `fullName` (required)
     - `phone` (required, validated with `libphonenumber-js`)
     - `email` (required)
     - `resume` (required: PDF/DOC/DOCX, max 5 MB)
     - `domainId` (required dropdown from active `domains`)
     - `expectedSalary` (optional number + currency `INR`/`USD` + period `year`/`month`)
     - `experienceYears` (required)
     - `qualification` (required)
     - DPDP Consent checkbox + `/privacy` link (required, stored as `consent_at`)
   - **Logged-in verified candidate autofill:** Prefill all fields + stored `profiles.resume_path` (with a toggle to upload a different resume for this specific application). Any field can be overridden per application.
   - **Guests:** Must work cleanly without logging in.
   - **Local draft autosave:** Save form fields (excluding file binary) in `localStorage` keyed by `job.id`; clear on successful submit; show retry banner if network fails.

2. **Signed-URL Resume Upload + Magic-Byte Inspection:**
   - Guests and overrides upload directly to the private `resumes` bucket via a short-lived signed upload URL (`createApplicationUploadUrlAction` with Turnstile + rate limit).
   - Path format: `guest-{uuid}/{uuid}.{ext}` for guests or `{user.id}/{uuid}.{ext}` for logged-in overrides (never original filename).
   - Re-use `hasValidResumeMagicBytes()` from `src/lib/security/resume.ts` server-side before inserting the application; delete invalid uploads immediately.

3. **`submitApplicationAction` (`src/actions/apply.ts`):**
   - Enforce `assertSameOrigin()`.
   - Re-validate all fields server-side with Zod.
   - Verify Cloudflare Turnstile token (`verifyTurnstileToken`).
   - Rate limit (`checkRateLimit`: e.g., 5 per hour per IP + per `lower(email)`).
   - Re-check job is `status = 'published'` and not past `closing_date`.
   - Insert snapshot fields into `applications` using **`createSupabaseAdminClient()`** (`service_role` — remember RLS intentionally blocks direct client `INSERT` on `applications`!).
   - Handle `23505` unique violation (`unique(job_id, lower(email))`) with a clear friendly duplicate message.
   - Link `user_id` if submitted by an authenticated verified user.
   - Send confirmation email via **Nodemailer (`src/lib/email/mailer.ts`)** (or optional `MAIL_WEBHOOK_URL` PHP endpoint), redacting PII in logs (`redactEmail`, `redactPhone`).
   - Show confirmation/success screen with link to `/my-applications` (or `/jobs`).

4. **Tests:** Unit tests for application Zod schema + duplicate/closing-date edge cases + form component tests.

---

### Website Phase 2 (PRD Phase 6) — Installable PWA & Offline Support

1. **Manifest & Icons:**
   - Create `src/app/manifest.ts` (`name`, `short_name`, `theme_color: "#1d4ed8"`, `background_color: "#ffffff"`, `display: "standalone"`, `start_url: "/"`).
   - Add 3J Infotech icons in `public/icons/` (`icon-192.png`, `icon-512.png`, `icon-512-maskable.png`) and mobile/desktop screenshots in `public/screenshots/`.
2. **Serwist Service Worker (`src/app/sw.ts`):**
   - Configure `@serwist/next` cleanly in `next.config.ts`.
   - **CRITICAL CACHE SECURITY RULES:**
     - **NEVER cache** `/admin/*`, `/account/*`, `/my-applications/*`, `/auth/*`, `/api/*` personal data, or any Supabase signed URLs (`storage/v1/object/sign/...`).
     - Cache **ONLY** static assets, app shell, `/offline`, and public job listings (`/`, `/jobs`, `/jobs/[slug]`) with versioned cache names.
     - Clear runtime caches on logout (`signOutAction` / client sign-out handler).
3. **Offline Fallback & Install UI:**
   - Build `src/app/offline/page.tsx`.
   - Build `src/components/pwa/InstallButton.tsx` (in `PublicHeader` and Home hero):
     - Android / Chrome / Edge: capture `beforeinstallprompt`, trigger `prompt()` on click, track install analytics event.
     - iOS Safari: open `src/components/pwa/IOSInstallModal.tsx` with illustrated **Share → Add to Home Screen → Add** steps.
     - Hide button automatically when already installed (`window.matchMedia('(display-mode: standalone)').matches`).
     - Unsupported desktop/other browsers: show concise "Open in Chrome / Safari to install" hint.

---

### Website Phase 3 (PRD Phase 7 Scope for Website) — Security Headers, E2E & Lighthouse QA

1. **Security Headers & Nonce CSP (`src/middleware.ts` & `next.config.ts`):**
   - Nonce-based `Content-Security-Policy` (`default-src 'self'`, script nonce, no `unsafe-inline` scripts, allow-list only `NEXT_PUBLIC_SUPABASE_URL`, `challenges.cloudflare.com`, and Sentry if enabled).
   - Add `Strict-Transport-Security` (HSTS), `X-Frame-Options: DENY` + `frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-Content-Type-Options: nosniff`. No wildcard CORS.
2. **Playwright E2E Suite (`tests/e2e/`):**
   - Guest application flow (including file upload + duplicate guard).
   - Candidate signup → verify → `/account` → `/jobs/[slug]/apply` autofill & field override.
   - Install button visibility & iOS modal flow.
3. **Performance & Accessibility Audit:**
   - Verify **Lighthouse mobile 90+** on `/`, `/jobs`, `/jobs/[slug]`, LCP < 2.5s on 4G, First Load JS < 200 KB on public routes, and **WCAG 2.1 AA** pass (keyboard nav, contrast, labels, `>= 44px` tap targets).

---

## 4. Critical Rules & Gotchas You Must Know

1. **Never import `src/lib/supabase/admin.ts` or `getServerEnv()` in client files:** `SUPABASE_SERVICE_ROLE_KEY` must stay strictly server-only.
2. **Never commit `.env.local`:** Get your local `.env.local` keys securely from the team lead (based on `.env.example`).
3. **Keep `notFound()` returning HTTP 404 on `/jobs/[slug]`:** Do **not** add `loading.tsx` inside `src/app/(public)/` or `src/app/(public)/jobs/` (parent `loading.tsx` turns child `notFound()` calls into HTTP 200 soft-404 streams). Use inline `<Suspense>` inside pages instead (like `src/app/(public)/jobs/page.tsx` does).
4. **PowerShell / Windows tip:** Keep `src/lib/security/resume.ts` free of `node:*` imports so client components can safely import `MAX_RESUME_BYTES`.
5. **Checks before every commit/PR:**
   ```bash
   npm run format:check
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```
