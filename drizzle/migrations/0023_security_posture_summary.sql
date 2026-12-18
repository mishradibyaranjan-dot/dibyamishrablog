CREATE OR REPLACE FUNCTION public.security_posture_summary()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  SELECT jsonb_build_object(
    'tables_total', (
      SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r'
    ),
    'tables_without_rls', (
      SELECT coalesce(jsonb_agg(c.relname ORDER BY c.relname), '[]'::jsonb)
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity
    ),
    'tables_locked_no_policy', (
      SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
        AND NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid)
    ),
    'definer_functions_total', (
      SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.prosecdef
    ),
    'definer_functions_anon', (
      SELECT coalesce(jsonb_agg(DISTINCT p.proname), '[]'::jsonb)
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.prosecdef
        AND has_function_privilege('anon', p.oid, 'EXECUTE')
    ),
    'buckets_total', (SELECT count(*) FROM storage.buckets),
    'buckets_public', (
      SELECT coalesce(jsonb_agg(b.id ORDER BY b.id), '[]'::jsonb)
      FROM storage.buckets b WHERE b.public
    )
  );
$$;

REVOKE ALL ON FUNCTION public.security_posture_summary() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.security_posture_summary() TO service_role;