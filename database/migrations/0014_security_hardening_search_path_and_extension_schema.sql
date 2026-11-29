-- 0014_security_hardening_search_path_and_extension_schema.sql
--
-- RECONSTRUCTED, NOT YET VERIFIED AGAINST THE LIVE DATABASE.
-- This migration was applied directly to mv-travel-os-dev in Sprint 1B.1
-- (docs/backend/sprint-1b1-database-deployment-report.md §16) and never
-- committed. This file rebuilds it from that report's description so a new
-- environment (production) gets the same hardening. Before it is relied on,
-- replace the body with the verbatim SQL from
--   select statements from supabase_migrations.schema_migrations
--   where name = '0014_security_hardening_search_path_and_extension_schema';
-- on mv-travel-os-dev, and keep the live `version` as the file prefix once
-- migrations move to supabase/migrations.
--
-- Assumption to verify: the fixed search_path is `public`, matching the
-- three RLS helper functions in database/policies/0001_helper_functions.sql.
-- Check with: select proname, proconfig from pg_proc
--   where proname in ('set_updated_at','forbid_mutation');

alter function public.set_updated_at() set search_path = public;
alter function public.forbid_mutation() set search_path = public;

-- citext was created in `public` by 0001 (no schema given). Move it next to
-- pgcrypto/uuid-ossp. Existing citext columns keep working; the type is
-- resolved through search_path, which includes `extensions` on Supabase.
alter extension citext set schema extensions;
