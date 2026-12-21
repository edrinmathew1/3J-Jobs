-- ============================================================================
-- Phase 1: Helper Functions & Row Level Security Policies (Default Deny)
-- ============================================================================

-- Helper: true when the current authenticated user is an active staff member
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff
    WHERE user_id = auth.uid()
      AND is_active = true
  );
$$;

-- Helper: returns the active role ('recruiter', 'admin', 'super_admin') or NULL
CREATE OR REPLACE FUNCTION public.staff_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.staff
  WHERE user_id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff() TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.staff_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_role() TO anon, authenticated, service_role;

-- Enable RLS on EVERY table (default deny)
ALTER TABLE public.domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- domains policies
-- ----------------------------------------------------------------------------
CREATE POLICY domains_public_read
  ON public.domains
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE POLICY domains_staff_read_all
  ON public.domains
  FOR SELECT
  TO authenticated
  USING (public.is_staff());

CREATE POLICY domains_staff_write
  ON public.domains
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_staff());

CREATE POLICY domains_staff_update
  ON public.domains
  FOR UPDATE
  TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

CREATE POLICY domains_admin_delete
  ON public.domains
  FOR DELETE
  TO authenticated
  USING (public.staff_role() IN ('admin', 'super_admin'));

-- ----------------------------------------------------------------------------
-- staff policies (anon has zero access; staff can read own row; admins manage all)
-- ----------------------------------------------------------------------------
CREATE POLICY staff_self_read
  ON public.staff
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY staff_admin_select
  ON public.staff
  FOR SELECT
  TO authenticated
  USING (public.staff_role() IN ('admin', 'super_admin'));

CREATE POLICY staff_admin_insert
  ON public.staff
  FOR INSERT
  TO authenticated
  WITH CHECK (public.staff_role() IN ('admin', 'super_admin'));

CREATE POLICY staff_admin_update
  ON public.staff
  FOR UPDATE
  TO authenticated
  USING (public.staff_role() IN ('admin', 'super_admin'))
  WITH CHECK (public.staff_role() IN ('admin', 'super_admin'));

CREATE POLICY staff_admin_delete
  ON public.staff
  FOR DELETE
  TO authenticated
  USING (public.staff_role() IN ('admin', 'super_admin'));

-- ----------------------------------------------------------------------------
-- profiles policies (strictly own row only; no anon access; no cross-candidate read)
-- ----------------------------------------------------------------------------
CREATE POLICY profiles_own_select
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY profiles_own_insert
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY profiles_own_update
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY profiles_own_delete
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING (id = auth.uid());

-- ----------------------------------------------------------------------------
-- jobs policies (public sees only published & non-expired; staff manage; admin deletes)
-- ----------------------------------------------------------------------------
CREATE POLICY jobs_public_read
  ON public.jobs
  FOR SELECT
  TO anon, authenticated
  USING (
    status = 'published'
    AND (closing_date IS NULL OR closing_date >= current_date)
  );

CREATE POLICY jobs_staff_read_all
  ON public.jobs
  FOR SELECT
  TO authenticated
  USING (public.is_staff());

CREATE POLICY jobs_staff_insert
  ON public.jobs
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_staff());

CREATE POLICY jobs_staff_update
  ON public.jobs
  FOR UPDATE
  TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

CREATE POLICY jobs_admin_delete
  ON public.jobs
  FOR DELETE
  TO authenticated
  USING (public.staff_role() IN ('admin', 'super_admin'));

-- ----------------------------------------------------------------------------
-- applications policies
-- No anon read. No direct client INSERT (service_role Server Action inserts only).
-- Candidate reads own applications; active staff read & update applications.
-- ----------------------------------------------------------------------------
CREATE POLICY applications_owner_read
  ON public.applications
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY applications_staff_read
  ON public.applications
  FOR SELECT
  TO authenticated
  USING (public.is_staff());

CREATE POLICY applications_staff_update
  ON public.applications
  FOR UPDATE
  TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- ----------------------------------------------------------------------------
-- application_notes policies (active staff only)
-- ----------------------------------------------------------------------------
CREATE POLICY application_notes_staff_read
  ON public.application_notes
  FOR SELECT
  TO authenticated
  USING (public.is_staff());

CREATE POLICY application_notes_staff_insert
  ON public.application_notes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_staff()
    AND EXISTS (
      SELECT 1
      FROM public.staff s
      WHERE s.id = staff_id
        AND s.user_id = auth.uid()
        AND s.is_active = true
    )
  );

CREATE POLICY application_notes_author_or_admin_update
  ON public.application_notes
  FOR UPDATE
  TO authenticated
  USING (
    public.staff_role() IN ('admin', 'super_admin')
    OR EXISTS (
      SELECT 1
      FROM public.staff s
      WHERE s.id = staff_id
        AND s.user_id = auth.uid()
        AND s.is_active = true
    )
  )
  WITH CHECK (public.is_staff());

CREATE POLICY application_notes_author_or_admin_delete
  ON public.application_notes
  FOR DELETE
  TO authenticated
  USING (
    public.staff_role() IN ('admin', 'super_admin')
    OR EXISTS (
      SELECT 1
      FROM public.staff s
      WHERE s.id = staff_id
        AND s.user_id = auth.uid()
        AND s.is_active = true
    )
  );

-- ----------------------------------------------------------------------------
-- audit_log policies (admin/super_admin SELECT only; append-only via service_role)
-- ----------------------------------------------------------------------------
CREATE POLICY audit_log_admin_read
  ON public.audit_log
  FOR SELECT
  TO authenticated
  USING (public.staff_role() IN ('admin', 'super_admin'));
