-- ============================================================================
-- Remove Development-Only Mock Job Listings
-- Deletes only jobs with the 'mock-' slug prefix.
-- ============================================================================

DELETE FROM public.jobs
WHERE slug LIKE 'mock-%';
