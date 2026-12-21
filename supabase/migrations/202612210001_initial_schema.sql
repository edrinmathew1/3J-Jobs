-- ============================================================================
-- Phase 1: Initial Database Schema for 3J Infotech Job Portal + CRM
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Helper trigger to keep updated_at current on row modification
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. domains (CRM-managed job domains / categories)
CREATE TABLE IF NOT EXISTS public.domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_domains_updated_at
  BEFORE UPDATE ON public.domains
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. staff (invite-only CRM users linked to auth.users)
CREATE TABLE IF NOT EXISTS public.staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('recruiter', 'admin', 'super_admin')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_staff_updated_at
  BEFORE UPDATE ON public.staff
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. profiles (registered candidate profile, 1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone text,
  email text NOT NULL,
  domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  expected_salary numeric(12, 2) CHECK (expected_salary IS NULL OR expected_salary >= 0),
  salary_currency text NOT NULL DEFAULT 'INR',
  salary_period text NOT NULL DEFAULT 'year' CHECK (salary_period IN ('year', 'month', 'hour')),
  experience_years numeric(4, 1) NOT NULL DEFAULT 0 CHECK (experience_years >= 0 AND experience_years <= 60),
  qualification text,
  resume_path text,
  resume_updated_at timestamptz,
  consent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. jobs
CREATE TABLE IF NOT EXISTS public.jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  domain_id uuid NOT NULL REFERENCES public.domains(id) ON DELETE RESTRICT,
  location text NOT NULL,
  work_mode text NOT NULL CHECK (work_mode IN ('onsite', 'hybrid', 'remote')),
  job_type text NOT NULL CHECK (job_type IN ('full_time', 'part_time', 'contract', 'internship')),
  experience_min numeric(4, 1) NOT NULL DEFAULT 0 CHECK (experience_min >= 0),
  experience_max numeric(4, 1) CHECK (experience_max IS NULL OR experience_max >= experience_min),
  salary_min numeric(12, 2) CHECK (salary_min IS NULL OR salary_min >= 0),
  salary_max numeric(12, 2) CHECK (salary_max IS NULL OR salary_min IS NULL OR salary_max >= salary_min),
  salary_currency text NOT NULL DEFAULT 'INR',
  salary_period text NOT NULL DEFAULT 'year' CHECK (salary_period IN ('year', 'month', 'hour')),
  show_salary boolean NOT NULL DEFAULT false,
  openings integer NOT NULL DEFAULT 1 CHECK (openings > 0),
  jd_html text NOT NULL,
  requirements text NOT NULL DEFAULT '',
  closing_date date,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed', 'archived')),
  created_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(location, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(requirements, '')), 'B') ||
    setweight(to_tsvector('english', regexp_replace(coalesce(jd_html, ''), '<[^>]+>', ' ', 'g')), 'C')
  ) STORED
);

CREATE TRIGGER trg_jobs_updated_at
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_jobs_status_closing_date
  ON public.jobs (status, closing_date);
CREATE INDEX IF NOT EXISTS idx_jobs_domain_id
  ON public.jobs (domain_id);
CREATE INDEX IF NOT EXISTS idx_jobs_search_vector
  ON public.jobs USING GIN (search_vector);

-- 5. applications (snapshot fields preserved even if candidate edits profile later)
CREATE TABLE IF NOT EXISTS public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE RESTRICT,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  domain_id uuid NOT NULL REFERENCES public.domains(id) ON DELETE RESTRICT,
  expected_salary numeric(12, 2) CHECK (expected_salary IS NULL OR expected_salary >= 0),
  salary_currency text NOT NULL DEFAULT 'INR',
  salary_period text NOT NULL DEFAULT 'year' CHECK (salary_period IN ('year', 'month', 'hour')),
  experience_years numeric(4, 1) NOT NULL CHECK (experience_years >= 0 AND experience_years <= 60),
  qualification text NOT NULL,
  resume_path text NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (
    status IN ('new', 'reviewed', 'shortlisted', 'interview', 'offered', 'hired', 'rejected')
  ),
  consent_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_applications_updated_at
  BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Duplicate guard: one application per email per job (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS uidx_applications_job_lower_email
  ON public.applications (job_id, lower(email));
CREATE INDEX IF NOT EXISTS idx_applications_job_status
  ON public.applications (job_id, status);
CREATE INDEX IF NOT EXISTS idx_applications_user_id
  ON public.applications (user_id);
CREATE INDEX IF NOT EXISTS idx_applications_lower_email
  ON public.applications (lower(email));

-- 6. application_notes (internal recruiter/admin notes)
CREATE TABLE IF NOT EXISTS public.application_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_application_notes_updated_at
  BEFORE UPDATE ON public.application_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_application_notes_app_created
  ON public.application_notes (application_id, created_at DESC);

-- 7. audit_log (strictly append-only)
CREATE TABLE IF NOT EXISTS public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip inet,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created_at
  ON public.audit_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_entity
  ON public.audit_log (entity, entity_id);

-- Enforce append-only semantics on audit_log even for privileged roles
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is strictly append-only; % is not permitted', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_log_immutable ON public.audit_log;
CREATE TRIGGER trg_audit_log_immutable
  BEFORE UPDATE OR DELETE ON public.audit_log
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- Enable Supabase Realtime on applications (RLS still restricts delivery to staff)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'applications'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.applications;
    END IF;
  END IF;
END;
$$;
