-- ============================================================================
-- Phase 1: Private 'resumes' Storage Bucket & Storage RLS Policies
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'resumes',
  'resumes',
  false,
  5242880,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Ensure storage.objects RLS is active (enabled by default in Supabase)
-- Path layout: resumes/{user_or_guest_id}/{uuid}.{ext}
-- Candidates can access only objects inside their own auth.uid() top-level folder.
-- Staff can read resumes (via 60s server-generated signed URLs logged in audit_log).

DROP POLICY IF EXISTS resumes_candidate_own_select ON storage.objects;
CREATE POLICY resumes_candidate_own_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS resumes_candidate_own_insert ON storage.objects;
CREATE POLICY resumes_candidate_own_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS resumes_candidate_own_update ON storage.objects;
CREATE POLICY resumes_candidate_own_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS resumes_candidate_own_delete ON storage.objects;
CREATE POLICY resumes_candidate_own_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS resumes_staff_read ON storage.objects;
CREATE POLICY resumes_staff_read
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND public.is_staff()
  );
