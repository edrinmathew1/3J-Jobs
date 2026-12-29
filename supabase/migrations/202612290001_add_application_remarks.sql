-- ============================================================================
-- Add optional additional_remarks column to public.applications
-- Idempotent migration (safe to re-run).
-- ============================================================================

ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS additional_remarks text;
