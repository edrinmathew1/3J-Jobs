-- ============================================================================
-- Soft-Delete (Move to Trash) & Admin Permanent Delete for Applications
-- ============================================================================

ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_applications_active_created
  ON public.applications (created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_applications_trash_deleted
  ON public.applications (deleted_at DESC)
  WHERE deleted_at IS NOT NULL;

DROP POLICY IF EXISTS applications_admin_delete ON public.applications;
CREATE POLICY applications_admin_delete
  ON public.applications
  FOR DELETE
  TO authenticated
  USING (public.staff_role() IN ('admin', 'super_admin'));

-- Exclude trashed applications from active job application counters.
CREATE OR REPLACE FUNCTION public.get_application_counts_by_job()
RETURNS TABLE (job_id uuid, total_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.job_id, count(*)::bigint AS total_count
  FROM public.applications a
  WHERE public.is_staff()
    AND a.deleted_at IS NULL
  GROUP BY a.job_id;
$$;
