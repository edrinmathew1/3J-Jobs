# Job Portal + CRM + PWA: PRD, Architecture, Security and Antigravity Prompt

Prepared for Edrin | 3J Infotech Solutions | December 2026

This document has five parts: the PRD, the architecture, the security rules, the build plan, and a copy-paste prompt for Antigravity. Section 8 lists the decisions I made for you; change any of them before you start the build.

## 1. Product Requirements Document (PRD)

### 1.1 Overview

A job portal where candidates browse openings, read job descriptions (JDs) and apply, plus an admin CRM where staff post and manage jobs and review applicants. The CRM is the single source of truth: anything an admin publishes appears on the public website immediately. The website is also an installable app (PWA) for Android and iOS, with a visible “Download the app” button.

### 1.2 Goals and non-goals

**Goals**

- Candidates can find a job, read the JD and apply in under 2 minutes.
- Registered candidates apply in about 30 seconds because their details autofill.
- Admins can post a job, see applicants and move them through a hiring pipeline without touching code.
- Fast and smooth on low-end Android phones (a priority for your earlier 3J sites too).
- Installable on Android and iOS without an app store.

**Non-goals for v1**

- Employer self-service accounts (only internal admins post jobs).
- In-app chat or video interviews.
- Native Play Store / App Store builds (can be added later by wrapping the PWA with Capacitor).
- AI resume ranking (listed as a v2 idea).

### 1.3 User roles

| Role | Who | Can do |
| --- | --- | --- |
| Visitor | Anyone | Browse jobs, view JDs, apply as guest, install the app |
| Candidate | Registered user | Everything a visitor can, plus profile with resume, autofilled applications, application history and status |
| Recruiter | Staff | Manage jobs and applicants in the CRM |
| Admin | Senior staff | Everything a recruiter can, plus manage staff accounts, delete data and view audit logs |
| Super Admin | You / company owner | Everything, plus system settings |

### 1.4 User stories

**Visitor / candidate**

- As a visitor, I can see a list of open jobs and filter by domain, location, job type and experience.
- As a visitor, I can open a job and read the full JD, with requirements, salary range if provided, and the closing date.
- As a visitor, I can apply by filling the form: name, phone, email, resume, domain, expected salary, experience / qualification.
- As a visitor, I can create an account with the same details plus a resume.
- As a candidate, I log in and the application form is prefilled from my profile, including my stored resume. I can override any field for a specific application.
- As a candidate, I can update my profile and replace my resume.
- As a candidate, I can see which jobs I applied to and the current status of each.
- As a candidate, I get a confirmation email after applying.
- As a user, I can tap “Download the app” and install the portal on my phone.

**Admin / recruiter**

- I can create, edit, publish, unpublish, close and delete job postings with a rich-text JD.
- I can see all applicants, filter by job, domain, status, experience and date, and search by name, email or phone.
- I can open an applicant, download the resume, change status and add internal notes.
- I can export applicants to CSV.
- I see a dashboard: open jobs, new applications today, applications per job, pipeline counts.
- (Admin only) I can add and remove staff accounts and assign roles.

### 1.5 Functional requirements

**A. Public website**

- F-A1: Home page with hero, search bar, featured jobs, domain categories, “Download the app” button.
- F-A2: Jobs listing page with search, filters, sorting (newest, closing soon) and pagination.
- F-A3: Job detail page at `/jobs/[slug]` with the full JD, an Apply button and a share link. Server-rendered for SEO, with JobPosting structured data (schema.org) so jobs can appear in Google Jobs.
- F-A4: Application form with these fields:
  - Full name (required)
  - Phone (required, validated)
  - Email (required, validated)
  - Resume (required, PDF / DOC / DOCX, max 5 MB)
  - Domain (required, dropdown managed from the CRM)
  - Expected salary (optional, number plus currency / period)
  - Experience / qualification (required: years of experience plus highest qualification)
- F-A5: Duplicate guard: one application per email per job.
- F-A6: Success screen plus confirmation email.
- F-A7: Sign up, log in, forgot password, email verification. Optional Google login.
- F-A8: Profile page: personal details, resume, preferences. Used to autofill applications.
- F-A9: “My applications” page with status.
- F-A10: Static pages: About, Contact, Privacy Policy, Terms.

**B. CRM (admin panel)**

- F-B1: Secure login, with 2FA required for admin and super admin.
- F-B2: Dashboard with KPIs and charts.
- F-B3: Jobs module: list, create, edit, duplicate, publish toggle, close, archive. Fields: title, slug, domain, location, work mode (onsite / hybrid / remote), job type, experience range, salary range, openings, JD (rich text), requirements, closing date, status.
- F-B4: Applicants module: table with filters, bulk status change, detail drawer, resume preview / download, notes, CSV export.
- F-B5: Pipeline statuses: New, Reviewed, Shortlisted, Interview, Offered, Hired, Rejected.
- F-B6: Domains module (managed dropdown values).
- F-B7: Staff module (admin only): invite, change role, deactivate.
- F-B8: Audit log view (admin only).
- F-B9: Realtime: a new application appears in the CRM without a refresh.

**C. Installable app (PWA)**

- F-C1: Web app manifest (name, icons, theme colour, standalone display), service worker and offline fallback page.
- F-C2: Cached app shell, and cached last-viewed jobs list for offline reading.
- F-C3: “Download the app” button:
  - Android / Chrome / Edge: capture the `beforeinstallprompt` event and trigger it on click.
  - iOS Safari: no programmatic install exists, so the button opens a short modal with the Share, then “Add to Home Screen” steps, with screenshots.
  - Already installed: hide the button (check `display-mode: standalone`).
  - Unsupported browsers: show a “Open in Chrome / Safari” hint.
- F-C4: Optional v1.1: web push notifications for status changes (works on Android and on iOS 16.4+ once installed).

### 1.6 Non-functional requirements

| Area | Target |
| --- | --- |
| Performance | Lighthouse 90+ on mobile; LCP under 2.5 s on 4G; JS budget under 200 KB on the public pages |
| Accessibility | WCAG 2.1 AA |
| Availability | 99.5% or better (managed hosting) |
| Responsiveness | 360 px phones up to desktop; the CRM is usable on tablets |
| Scale (v1) | 10k candidates, 1k jobs, 100k applications without redesign |
| Browser support | Last 2 versions of Chrome, Safari, Edge, Firefox |
| Compliance | India DPDP Act 2023 (consent, purpose, deletion on request) |

### 1.7 Success metrics

- Application completion rate above 60% (started to submitted).
- Median time to apply under 90 s for guests and under 30 s for registered users.
- Share of applicants who register: 30% or more.
- Admin time to publish a job under 3 minutes.
- PWA installs per 100 mobile visitors (tracked).

### 1.8 Edge cases to handle

- Closing date passes: the job auto-closes and the Apply button is disabled.
- Admin unpublishes a job after people applied: applications remain visible in the CRM.
- Candidate deletes their account: personal data and resume are removed, and an anonymised record is kept for the company’s reporting.
- Resume upload fails or is a disguised executable: reject with a clear message.
- Same email applies as guest, then registers later: link the earlier applications to the new account after email verification.
- Slow or offline network during submit: show a retry state and never lose the form data (autosave draft locally).

## 2. Recommended Tech Stack

Your earlier 3J sites were plain HTML/CSS/JS. This project needs authentication, a database, file storage, role-based access and a PWA, so a framework and a managed backend will save you weeks and give you better security than hand-rolling it.

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 15 (App Router) + TypeScript | One codebase for the website and the CRM; server rendering for SEO; route groups for role separation |
| Styling | Tailwind CSS + shadcn/ui | Fast, consistent, accessible components; theme in 3J blue / white |
| Backend / DB | Supabase (Postgres, Auth, Storage, Realtime) | Row Level Security enforces access in the database itself; built-in auth and file storage |
| Validation | Zod (shared client and server) | One schema, checked in both places |
| Forms | React Hook Form | Small, fast forms |
| PWA | Serwist (service worker) + manifest | Maintained successor to next-pwa for the App Router |
| Email | Resend (or the company SMTP) | Confirmation and status emails |
| Bot protection | Cloudflare Turnstile | Free, privacy-friendly CAPTCHA |
| Hosting | Vercel (app) + Supabase (backend) | You already use Vercel for 3JUMF |
| Monitoring | Sentry + Vercel Analytics | Errors and performance |

If the company needs a self-hosted setup, swap Supabase for PostgreSQL + Auth.js + S3-compatible storage; the rest of the design stays the same.

## 3. System Architecture

### 3.1 High-level view

```
┌──────────────────────────── Clients ────────────────────────────┐
│  Browser (public site)   Installed PWA (Android / iOS)   CRM UI  │
└──────────────┬───────────────────────┬───────────────────┬──────┘
               │ HTTPS                 │                   │
        ┌──────▼───────────────────────▼───────────────────▼──────┐
        │           Next.js app on Vercel (single codebase)         │
        │  (public)  routes: /, /jobs, /jobs/[slug], /apply          │
        │  (candidate) routes: /account, /my-applications            │
        │  (admin) routes: /admin/*   ← middleware: role check       │
        │  Server Actions / Route Handlers (validate with Zod)       │
        └──────┬───────────────────────┬───────────────────┬────────┘
               │                       │                   │
        ┌──────▼──────┐        ┌───────▼───────┐    ┌──────▼──────┐
        │ Supabase    │        │ Supabase      │    │ Email       │
        │ Postgres    │        │ Storage       │    │ (Resend)    │
        │ + RLS       │        │ private bucket│    └─────────────┘
        │ + Realtime  │        │ resumes       │
        └─────────────┘        └───────────────┘
```

### 3.2 Key flows

**Admin posts a job**

1. Admin logs in to `/admin` (2FA). Middleware checks the session and role.
2. Admin fills the job form and clicks Publish. A server action validates it and inserts into `jobs` with `status = 'published'`.
3. Public pages revalidate (on-demand revalidation by tag), so the job appears on the site within seconds.

**Candidate applies (guest or registered)**

1. The job page loads from the server; the form is prefilled from `profiles` if the user is logged in.
2. The resume goes directly to a private storage bucket through a short-lived signed upload URL (the file never passes through your server).
3. The server action re-validates all fields, checks the file’s type and size, checks the duplicate rule, checks Turnstile, then inserts into `applications`.
4. A confirmation email is sent, and Realtime pushes the new row to open CRM sessions.

**Admin reviews applicants**

1. The CRM queries `applications` joined with `jobs`. RLS lets only staff read them.
2. Resume viewing uses a signed URL that expires in 60 seconds, generated per click and logged.

**Install the app**

1. The service worker and manifest make the site installable.
2. On Android, the page stores the `beforeinstallprompt` event and the button calls `prompt()`.
3. On iOS, the button opens the Add to Home Screen instructions.

### 3.3 Database schema

All tables have `id uuid primary key default gen_random_uuid()`, `created_at` and `updated_at` unless noted.

**profiles** (one per registered candidate; `id` references `auth.users`)

- full\_name, phone, email
- domain\_id, expected\_salary, salary\_currency, salary\_period
- experience\_years, qualification
- resume\_path (storage path), resume\_updated\_at
- consent\_at (when they accepted the privacy policy)

**staff** (who can access the CRM; `user_id` references `auth.users`)

- role: `recruiter` | `admin` | `super_admin`
- is\_active

**domains**

- name, slug, is\_active

**jobs**

- title, slug (unique), domain\_id, location, work\_mode, job\_type
- experience\_min, experience\_max, salary\_min, salary\_max, show\_salary (boolean)
- openings, jd\_html (sanitised), requirements, closing\_date
- status: `draft` | `published` | `closed` | `archived`
- created\_by, published\_at

**applications**

- job\_id, user\_id (nullable for guests)
- full\_name, phone, email, domain\_id, expected\_salary, experience\_years, qualification (these are snapshots taken at apply time, so later profile edits do not change history)
- resume\_path
- status: `new` | `reviewed` | `shortlisted` | `interview` | `offered` | `hired` | `rejected`
- consent\_at
- unique(job\_id, lower(email))

**application\_notes**

- application\_id, staff\_id, note

**audit\_log** (append-only)

- actor\_id, action, entity, entity\_id, metadata (jsonb), ip, created\_at

**Indexes:** jobs(status, closing\_date), jobs(domain\_id), applications(job\_id, status), applications(lower(email)), plus full-text search on jobs(title, jd\_html).

### 3.4 Folder structure

```
/src
  /app
    /(public)        home, jobs, jobs/[slug], about, contact, privacy, terms
    /(auth)          login, signup, forgot-password, verify
    /(candidate)     account, my-applications
    /admin           dashboard, jobs, applicants, domains, staff, audit
    /api             webhooks, health
    manifest.ts, sw.ts, offline/
  /components        ui/, jobs/, forms/, admin/, pwa/ (InstallButton, IOSInstallModal)
  /lib               supabase/ (client, server, admin), validation/, auth/, email/, security/
  /actions           apply.ts, jobs.ts, applicants.ts, profile.ts
/supabase
  /migrations        SQL files: tables, indexes, RLS policies, triggers
  seed.sql
/public              icons (192, 512, maskable), screenshots
```

### 3.5 API surface (server actions / route handlers)

| Action | Access | Notes |
| --- | --- | --- |
| listJobs, getJob | Public | Only `published` and not past closing date |
| createUploadUrl | Public + Turnstile | Signed URL, 5 MB cap, allowed MIME types |
| submitApplication | Public + Turnstile | Zod validation, duplicate check, rate limited |
| signUp, signIn, signOut, resetPassword | Public | Supabase Auth |
| getProfile, updateProfile, replaceResume | Candidate | Own row only |
| myApplications | Candidate | Own rows only |
| createJob, updateJob, setJobStatus, deleteJob | Staff (delete: admin) | Writes an audit entry |
| listApplicants, getApplicant, updateStatus, addNote | Staff | Writes an audit entry on change |
| getResumeUrl | Staff | 60 s signed URL, logged |
| exportApplicantsCsv | Staff | Logged; formula-injection safe |
| manageStaff | Admin | Invite, role change, deactivate |

## 4. UI / UX Direction

- Theme: 3J Infotech blue and white, clean and trustworthy, with subtle motion (Framer Motion only where it adds value, honouring `prefers-reduced-motion`).
- Mobile first. Large tap targets, sticky Apply button on the job page, a single-column form with inline validation.
- Skeleton loaders instead of spinners; optimistic UI for status changes in the CRM.
- CRM: sidebar layout, data tables with saved filters, a drawer for applicant details, light and dark mode.
- Install button: shown in the header and on the home page for eligible browsers; visually distinct from the main call to action.

## 5. Security Rules

These are requirements, not suggestions. Treat any violation as a bug.

### 5.1 Authentication and sessions

- S1. Use Supabase Auth only; never store or hash passwords yourself.
- S2. Passwords: minimum 10 characters, check against the breached-password list, no composition rules theatre.
- S3. Email verification is required before a candidate can use the profile or link past applications.
- S4. Staff accounts: invite only (no public staff signup), 2FA (TOTP) mandatory for `admin` and `super_admin`, recommended for `recruiter`.
- S5. Cookies: `HttpOnly`, `Secure`, `SameSite=Lax`; short access token life with refresh rotation.
- S6. Rate limit login, signup and password reset (for example 5 attempts per 15 minutes per IP and per account) with exponential backoff.
- S7. Generic error messages on login and reset (do not reveal whether an email exists).

### 5.2 Authorisation (the most important part)

- S8. **Row Level Security on every table, no exceptions.** Default deny; then add explicit policies.
- S9. Roles are checked server-side and in RLS. The UI hiding a button is never the control.
- S10. The `service_role` key is used only in server code, never imported into client bundles, and never prefixed `NEXT_PUBLIC_`.
- S11. Middleware protects `/admin/*` and `/account/*`; every server action re-checks the session and role itself.
- S12. Role changes and staff creation are admin-only and are audit logged.

Policy outline (write these as SQL migrations):

```sql
-- helper
create function is_staff() returns boolean language sql stable security definer as $$
  select exists (select 1 from staff where user_id = auth.uid() and is_active);
$$;
create function staff_role() returns text language sql stable security definer as $$
  select role from staff where user_id = auth.uid() and is_active;
$$;

-- jobs: public sees only live jobs; staff manage
alter table jobs enable row level security;
create policy jobs_public_read on jobs for select
  using (status = 'published' and (closing_date is null or closing_date >= current_date));
create policy jobs_staff_all on jobs for all using (is_staff()) with check (is_staff());

-- applications: no public read; candidate reads own; staff read/update
alter table applications enable row level security;
create policy app_owner_read on applications for select using (user_id = auth.uid());
create policy app_staff_read on applications for select using (is_staff());
create policy app_staff_update on applications for update using (is_staff());
-- inserts happen only through the server action (service role) after validation

-- profiles: own row only
alter table profiles enable row level security;
create policy profile_own on profiles for all using (id = auth.uid()) with check (id = auth.uid());

-- audit_log: staff read (admin only in app), nobody updates or deletes
alter table audit_log enable row level security;
create policy audit_admin_read on audit_log for select using (staff_role() in ('admin','super_admin'));
```

### 5.3 Resume and file security

- S14. The `resumes` bucket is **private**. There are no public URLs.
- S15. Uploads use a short-lived signed URL, with server-enforced limits: 5 MB, extensions `.pdf .doc .docx`, MIME type and magic-byte check (not just the extension).
- S16. Randomised storage paths: `resumes/{user_or_guest_id}/{uuid}.{ext}`. Never use the original filename in the path; store it as metadata only.
- S17. Viewing a resume needs a staff session and returns a 60-second signed URL; each access is logged.
- S18. If budget allows, scan uploads with ClamAV or a scanning API before staff can open them; mark the file `pending_scan` until clean.
- S19. Serve downloads with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.

### 5.4 Input handling and injection

- S20. Validate every input on the server with Zod, even if the client already did.
- S21. Use parameterised queries only (Supabase client or prepared statements); no string-built SQL.
- S22. JD content is rich text: sanitise on save and on render (DOMPurify / sanitize-html with a strict allow-list); never render raw HTML.
- S23. CSV export: prefix cells beginning with `=`, `+`, `-`, `@` with `'` to prevent formula injection.
- S24. Phone and email validated with proper libraries (libphonenumber for phone).

### 5.5 Web security headers and browser protections

- S25. Content Security Policy with nonces: `default-src 'self'`, no `unsafe-inline` scripts, allow only Supabase, Turnstile and analytics origins.
- S26. `Strict-Transport-Security` (HSTS with preload), `X-Frame-Options: DENY` (or `frame-ancestors 'none'`), `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` locked down.
- S27. CSRF: Server Actions with Origin checks; any custom POST route handler verifies the Origin header and a token.
- S28. CORS: no wildcard; the API accepts only your own origin.
- S29. Cloudflare Turnstile on signup, login (after failures), application submit and password reset.
- S30. Rate limit `submitApplication` (for example 5 per hour per IP and per email) with Upstash Redis or Vercel’s WAF.

### 5.6 Service worker and PWA safety

- S31. The service worker must **never cache** authenticated pages, `/admin/*`, API responses with personal data or signed URLs.
- S32. Cache only static assets, the app shell and the public job list; version the cache and clear it on logout.
- S33. Serve over HTTPS only (required for PWAs anyway).

### 5.7 Data protection and privacy (DPDP Act 2023)

- S34. Collect only the fields listed in the PRD. Show a consent checkbox with a link to the privacy policy on signup and on every application; store `consent_at`.
- S35. Provide self-service account deletion and a data export; delete resume files from storage when an account is deleted.
- S36. Retention: auto-delete applications and resumes of rejected candidates after 12 months (configurable), with a notice in the privacy policy.
- S37. Encrypt at rest and in transit (the managed platform provides both). Never log resumes, phone numbers or full emails in application logs or Sentry; scrub PII.
- S38. Restrict who can see salary and contact details: recruiters and above only.
- S39. Daily automated database backups, with a restore test each quarter.

### 5.8 Secrets and infrastructure

- S40. All secrets in environment variables (Vercel and Supabase dashboards); `.env*` is in `.gitignore`; provide `.env.example` with placeholders only.
- S41. Separate projects and keys for development, staging and production.
- S42. Run `npm audit` and Dependabot in CI; pin versions; a lockfile is committed.
- S43. Branch protection on `main`, required review, and no direct production deploys from local machines.
- S44. Principle of least privilege on every key; rotate keys when a team member leaves.

### 5.9 Audit and monitoring

- S45. `audit_log` records: login and logout of staff, job create / edit / publish / delete, applicant status changes, resume views, exports, staff and role changes.
- S46. Audit rows are append-only (no update or delete policy).
- S47. Alert on spikes in failed logins, application submissions and 5xx errors.

### 5.10 Pre-launch security checklist

- [ ] RLS enabled on all tables and tested with an anon, a candidate and a staff session
- [ ] Candidate A cannot read Candidate B’s profile, applications or resume (tested)
- [ ] Anon key cannot read `applications`, `staff`, `audit_log`
- [ ] Resume bucket is private; a direct URL returns 403
- [ ] 2FA enforced for admins
- [ ] Security headers verified (securityheaders.com or similar)
- [ ] Rate limits and Turnstile active
- [ ] A malicious upload (renamed `.exe`, oversized file) is rejected
- [ ] XSS attempt in a JD is neutralised
- [ ] Service worker does not cache `/admin` or personal data
- [ ] Backup restore tested; error tracking has PII scrubbing

## 6. Build Plan

| Phase | Scope | Rough time |
| --- | --- | --- |
| 0. Setup | Repo, Next.js + Tailwind, Supabase project, env files, CI, theme tokens | 1 day |
| 1. Database and security | Migrations, RLS, seed domains, storage bucket, helper functions, RLS tests | 2 days |
| 2. Public site | Home, jobs list, job detail, SEO, structured data | 3 days |
| 3. Auth and profile | Signup, login, verify, profile, resume upload, autofill | 3 days |
| 4. Applications | Apply form, validation, upload flow, duplicate guard, emails, Turnstile | 3 days |
| 5. CRM | Login + 2FA, dashboard, jobs CRUD, applicants table and drawer, notes, CSV | 5 days |
| 6. PWA | Manifest, icons, service worker, install button, iOS instructions, offline page | 2 days |
| 7. Hardening and QA | Security checklist, Lighthouse, accessibility, load test, bug fixing | 3 days |
| 8. Launch | Production env, domain, monitoring, backup check, handover docs | 1 day |

Total is roughly 3 to 4 weeks for one developer using Antigravity. Build in phase order; do not start the CRM before the RLS tests pass.

## 7. Testing and Acceptance

- Unit tests for Zod schemas and helper functions (Vitest).
- Integration tests for RLS (run SQL as anon, candidate A, candidate B, recruiter, admin).
- End-to-end tests (Playwright): guest apply, register then apply with autofill, admin posts a job and sees it live, admin changes status, install button visibility.
- Manual device tests: a low-end Android phone (Chrome), an iPhone (Safari Add to Home Screen), a desktop browser.
- **Done means:** all user stories work, the security checklist is fully ticked, Lighthouse mobile is 90+ on public pages, and installation works on both platforms.

## 8. Decisions I Made for You (change these if needed)

1. **Next.js + Supabase instead of plain HTML/JS**, because of auth, roles, storage and the PWA.
2. **One codebase for the website and the CRM** (CRM under `/admin`). If you want a separate `admin.yourdomain.com`, it is a small routing change.
3. **Guest applications are allowed**; an account is optional but gives autofill.
4. **PWA, not native apps.** iOS cannot trigger the install prompt from code, so iOS gets a guided modal.
5. **Only internal staff post jobs** in v1 (no employer accounts).
6. **Blue and white theme** to match the 3J Infotech brand.

## 9. The Antigravity Prompt

Paste the prompt below as your first message in Antigravity (Planning mode). Keep this document open or attach it as context; the prompt tells the agent to build in phases and stop after each one.

```
You are a senior full-stack engineer. Build a production-grade Job Portal + Admin CRM + installable PWA for 3J Infotech Solutions. Work in PHASES. After each phase, run the app, run tests, summarize what you did, and STOP and wait for my approval before the next phase. Create a Plan artifact first and show it to me before writing code.

## PRODUCT
- Public website where candidates browse jobs, open a job to read the full JD, and apply.
- Application form fields: full name, phone, email, resume (PDF/DOC/DOCX, max 5 MB), domain (dropdown), expected salary (optional), experience (years) and highest qualification.
- Candidates can create an account (same details + resume). When logged in, the application form is autofilled from their profile including their stored resume; any field can be overridden per application. Guests can also apply without an account.
- Admin CRM (under /admin) where staff create/edit/publish/close jobs with a rich-text JD, view applicants, filter/search, change pipeline status (New, Reviewed, Shortlisted, Interview, Offered, Hired, Rejected), add internal notes, export CSV, view dashboard KPIs. Admin can manage staff and roles and view an audit log.
- Jobs published in the CRM must appear on the public site within seconds (on-demand revalidation).
- The site is an installable PWA for Android and iOS with a visible "Download the app" button: on Android/Chrome/Edge capture `beforeinstallprompt` and call prompt() on click; on iOS Safari open a modal with Share -> Add to Home Screen steps; hide the button when already installed (display-mode: standalone).

## TECH STACK (do not substitute without asking)
Next.js 15 App Router + TypeScript (strict), Tailwind CSS + shadcn/ui, Supabase (Postgres, Auth, Storage, Realtime) with Row Level Security, Zod validation shared client/server, React Hook Form, Serwist for the service worker, Resend for email, Cloudflare Turnstile, Vitest + Playwright for tests, deploy target Vercel.

## DESIGN
Blue and white theme (3J Infotech brand), mobile-first, fast on low-end Android phones, skeleton loaders, subtle motion that respects prefers-reduced-motion, WCAG 2.1 AA, Lighthouse mobile 90+. CRM: sidebar layout, data tables with filters, applicant detail drawer, light/dark mode.

## DATABASE (Supabase migrations in /supabase/migrations)
Tables: profiles, staff (role: recruiter|admin|super_admin, is_active), domains, jobs (title, slug unique, domain_id, location, work_mode, job_type, experience_min/max, salary_min/max, show_salary, openings, jd_html sanitized, requirements, closing_date, status draft|published|closed|archived, created_by, published_at), applications (snapshot fields + job_id, nullable user_id, resume_path, status, consent_at, unique(job_id, lower(email))), application_notes, audit_log (append-only). Add indexes and full-text search on jobs.

## NON-NEGOTIABLE SECURITY RULES
1. Enable RLS on EVERY table, default deny. Public can only SELECT jobs where status='published' and not past closing_date. Candidates can only access their own profile/applications. Only active staff can read applications. audit_log is append-only. Applications are inserted only through a server action using the service role after validation.
2. The Supabase service_role key is used only in server code, never in client bundles, never NEXT_PUBLIC_.
3. Resumes bucket is PRIVATE. Uploads via short-lived signed URLs; enforce 5 MB, extension + MIME + magic-byte check; randomized storage paths (never original filename). Staff view resumes via 60-second signed URLs and every view is audit-logged. Serve with Content-Disposition: attachment and nosniff.
4. Validate every input server-side with Zod; parameterized queries only; sanitize JD HTML on save and render with a strict allow-list; CSV export must neutralize formula injection (=,+,-,@).
5. Middleware protects /admin/* and /account/*, AND every server action re-checks session + role. Never rely on hidden UI.
6. Staff accounts are invite-only; TOTP 2FA mandatory for admin and super_admin.
7. Rate limit login, signup, password reset and submitApplication; Turnstile on signup, application submit, password reset and login after failures. Generic auth error messages.
8. Security headers: nonce-based CSP, HSTS, frame-ancestors 'none', Referrer-Policy, Permissions-Policy, X-Content-Type-Options. No wildcard CORS. Origin checks on mutations.
9. Service worker must NEVER cache /admin, authenticated pages, personal data or signed URLs. Cache only static assets, app shell and the public job list; clear caches on logout.
10. Privacy (India DPDP Act 2023): consent checkbox + privacy policy link on signup and every application (store consent_at); self-service account deletion + data export that also deletes resume files; configurable retention job to delete rejected applications/resumes after 12 months; never log PII or resumes (scrub Sentry).
11. Secrets only in env vars; provide .env.example with placeholders; separate dev/staging/prod keys; commit lockfile; add Dependabot/npm audit in CI.

## PHASES (stop after each)
0. Project setup: Next.js, Tailwind, shadcn/ui, ESLint/Prettier, folder structure (/src/app with (public), (auth), (candidate), admin route groups; /components; /lib; /actions; /supabase/migrations), env handling, theme tokens, CI.
1. Database + security: migrations, RLS policies, helper functions is_staff()/staff_role(), seed domains and sample jobs, private resumes bucket + storage policies, RLS integration tests proving: anon cannot read applications/staff/audit_log; candidate A cannot read candidate B's data; recruiter can read applicants; only admin can read audit_log. Show me test results.
2. Public site: home, jobs list (search, filters, sort, pagination), job detail /jobs/[slug] (SSR, JobPosting JSON-LD, share link), static pages, 404/error pages.
3. Auth + profile: signup, login, email verification, forgot password, optional Google login, profile page with resume upload/replace, link earlier guest applications to the account after email verification.
4. Applications: apply form with autofill from profile, signed-URL resume upload, Zod validation, duplicate guard, Turnstile, rate limiting, local draft autosave, success page, confirmation email, My Applications page with status.
5. CRM: staff login + 2FA, dashboard KPIs/charts, jobs CRUD with rich-text editor (publish/unpublish/close/duplicate), applicants table (filters, search, bulk status, detail drawer, resume preview via signed URL, notes), CSV export, domains management, staff management, audit log, Realtime new-application updates. Trigger on-demand revalidation when jobs change.
6. PWA: manifest (name, icons 192/512/maskable, theme color, standalone), Serwist service worker, offline fallback page, InstallButton + IOSInstallModal components, analytics event for installs.
7. Hardening + QA: go through the security checklist, add Playwright E2E (guest apply, register-then-apply autofill, admin posts job and it appears live, status change, install button), Lighthouse and accessibility pass, fix issues.
8. Launch prep: production config, README with setup + deploy steps, runbook, backup/restore notes.

## WORKING RULES
- TypeScript strict, no `any`. Small reusable components. No secrets in code.
- Write tests alongside features. Run lint, typecheck and tests before finishing each phase.
- If a requirement is ambiguous, ask me one concise question rather than guessing, except where this prompt already decides it.
- Start now with the Plan artifact and Phase 0 only.
```

### Tips for using Antigravity well

- Keep it in Planning mode for the first run and review the Plan artifact before approving.
- Give it the real Supabase URL and keys only through `.env.local`, never pasted in chat.
- After Phase 1, personally try the RLS tests in the Supabase SQL editor. This phase protects every other phase.
- Commit to Git after each approved phase so you can roll back cleanly.
- If it drifts from the stack or the rules, paste Section 5 back in and tell it to re-read the security rules.

## 10. Open Questions for the Company

These do not block the start, but confirm them before launch:

1. Brand assets: logo, exact colours, domain name for the portal.
2. Email sender address (for confirmations and status emails).
3. Is applying as a guest acceptable, or should every applicant register?
4. Retention period for rejected applicants (I assumed 12 months).
5. Who gets admin versus recruiter access at launch?
6. Do you want Google login for candidates in v1?
