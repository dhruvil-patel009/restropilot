-- Fix search_path for billing RPCs that call pgcrypto's gen_random_bytes() / digest()
-- In Supabase, pgcrypto is installed in the `extensions` schema.

ALTER FUNCTION public.prepare_or_finalize_session_invoice(UUID, JSONB)
  SET search_path = public, extensions, pg_temp;

ALTER FUNCTION public.regenerate_invoice_receipt_link(UUID, UUID)
  SET search_path = public, extensions, pg_temp;
