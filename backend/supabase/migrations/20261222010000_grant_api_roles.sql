-- ============================================================================
-- Save the Paws — Grant Data API Role Privileges (Supabase Cloud Default Fix)
-- Migration: 20261222010000_grant_api_roles.sql
--
-- Fixes: "permission denied for table users" (42501) when Supabase's
-- auto_expose_new_tables is disabled and SQL-created tables lack explicit
-- Postgres GRANTs for `authenticated` / `anon`.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Authenticated users rely on strict Row Level Security (RLS) on every table
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- Anonymous users may only read public adoptable animals & verified shelters (still RLS-filtered)
GRANT SELECT ON public.animals, public.shelters TO anon;

-- Sequences & helper functions
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;
