-- ============================================================================
-- Phase 7: Query Performance Indexes & Staff Aggregated Application Count RPC
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_jobs_created_at_desc
  ON public.jobs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_applications_created_at_desc
  ON public.applications (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_applications_status_created
  ON public.applications (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_log_actor_created
  ON public.audit_log (actor_id, created_at DESC);

-- Staff-only aggregated count per job so /admin/jobs never pulls raw application rows.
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
  GROUP BY a.job_id;
$$;

REVOKE ALL ON FUNCTION public.get_application_counts_by_job() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_application_counts_by_job() TO authenticated, service_role;
