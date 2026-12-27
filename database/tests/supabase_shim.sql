-- supabase_shim.sql
-- Minimal stand-in for the parts of a Supabase database that
-- database/migrations + database/policies depend on, so the RLS/RBAC
-- tests can run on a plain local Postgres 15+ (no Docker, no Supabase CLI).
-- NOT for any real environment.

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key,
  email text
);

-- Same contract as Supabase's auth.uid(): the JWT `sub` claim of the
-- current request, or null outside a user request.
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

-- Same contract as Supabase's auth.jwt(): all claims of the current request.
create or replace function auth.jwt()
returns jsonb
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb;
$$;

-- Two-factor devices, only the columns policies/0041 reads.
create table if not exists auth.mfa_factors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('unverified', 'verified'))
);

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end $$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid(), auth.jwt() to anon, authenticated, service_role;

-- Supabase grants table/function privileges broadly and relies on RLS.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

-- Supabase keeps extensions in their own schema (migration 0014 moves
-- citext there) and ships a `storage` schema (migration 0030 + policy
-- 0017_media_storage create buckets and storage.objects policies).
create schema if not exists extensions;
grant usage on schema extensions to anon, authenticated, service_role;

create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets(id),
  name text
);
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
