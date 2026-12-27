-- 0041_mfa_aal2_enforcement.sql
-- Two-factor sign-in, stage 2 (docs/security/xac-thuc-2-lop.md).
--
-- Stage 1 checks the 6-digit code in the web server only. Someone holding a
-- stolen password could still call the Supabase API directly (the anon key is
-- public) and use the account's RLS rights with a password-only session.
-- From here on, a session of a person who turned two-factor on has no staff
-- rights until the code is typed (JWT claim `aal` = aal2).
--
-- * People without two-factor: nothing changes.
-- * The sign-in screens keep working before the code is typed: own profile,
--   own roles and own website access are readable by `= auth.uid()` policies
--   that do not go through these functions.
-- * Service role, cron jobs and Telegram approval are not affected.
-- * No data and no policy is changed: one new function, six existing helper
--   functions get one extra condition. Safe to re-run.
-- * Re-running policies/0001, 0007 or 0022 later puts the old bodies back;
--   run this file again after them.
--
-- Rollback: database/production/rollback_policies_0041.sql

begin;

create or replace function auth_mfa_ok()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    or not exists (
      select 1
      from auth.mfa_factors f
      where f.user_id = (select auth.uid()) and f.status = 'verified'
    );
$$;

comment on function auth_mfa_ok() is
  'False only when the caller turned two-factor on but this session has not typed a code yet (aal1).';

revoke execute on function auth_mfa_ok() from public, anon;
grant execute on function auth_mfa_ok() to authenticated;

create or replace function auth_is_active_account()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from user_profiles up
    where up.id = (select auth.uid())
      and (select auth_mfa_ok())
      and up.deleted_at is null
      and up.account_status not in ('SUSPENDED', 'DISABLED', 'TERMINATED')
  );
$$;

create or replace function auth_has_permission(permission_key text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from user_profiles up
    join user_roles ur on ur.user_profile_id = up.id
    join roles r on r.id = ur.role_id and r.status = 'ACTIVE'
    join role_permissions rp on rp.role_id = ur.role_id
    join permissions p on p.id = rp.permission_id
    where up.id = (select auth.uid())
      and (select auth_mfa_ok())
      and up.deleted_at is null
      and up.account_status not in ('SUSPENDED', 'DISABLED', 'TERMINATED')
      and p.key = permission_key
  );
$$;

create or replace function auth_has_role(role_key text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from user_profiles up
    join user_roles ur on ur.user_profile_id = up.id
    join roles r on r.id = ur.role_id and r.status = 'ACTIVE'
    where up.id = (select auth.uid())
      and (select auth_mfa_ok())
      and up.deleted_at is null
      and up.account_status not in ('SUSPENDED', 'DISABLED', 'TERMINATED')
      and r.key = role_key
  );
$$;

create or replace function auth_user_organization_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select organization_id
  from user_organization_memberships
  where user_profile_id = auth.uid() and status = 'ACTIVE'
    and (select auth_mfa_ok());
$$;

create or replace function auth_user_website_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  -- Sprint 1A.2: user_brand_memberships was removed (docs/backend/
  -- sprint-1a2-reduction-report.md §3) — organization membership now
  -- implies access to every website under every brand that organization
  -- owns; user_website_access remains for narrower, explicit grants
  -- (e.g. a contractor scoped to a single site who isn't a full org member).
  select w.id
  from websites w
  join brands b on b.id = w.brand_id
  where b.organization_id in (select auth_user_organization_ids())
  union
  select website_id from user_website_access
  where user_profile_id = auth.uid() and status = 'ACTIVE'
    and (select auth_mfa_ok());
$$;

create or replace function auth_lead_scope()
returns text
language sql
security definer
set search_path = public
stable
as $$
  with grants as (
    select
      r.key as role_key,
      (select array_agg(rs.scope_level::text) from role_scopes rs where rs.user_role_id = ur.id) as levels
    from user_profiles up
    join user_roles ur on ur.user_profile_id = up.id
    join roles r on r.id = ur.role_id and r.status = 'ACTIVE'
    join role_permissions rp on rp.role_id = ur.role_id
    join permissions p on p.id = rp.permission_id and p.key = 'forms.submission.read'
    where up.id = (select auth.uid())
      and (select auth_mfa_ok())
      and up.deleted_at is null
      and up.account_status not in ('SUSPENDED', 'DISABLED', 'TERMINATED')
  ),
  scoped as (
    select case
      when levels is null then
        case role_key when 'SALES' then 'own' when 'SALES_MANAGER' then 'team' else 'all' end
      when levels && array['ALL', 'ORGANIZATION', 'BRAND', 'WEBSITE'] then 'all'
      when levels && array['DEPARTMENT', 'BUSINESS_UNIT'] then 'team'
      else 'own'
    end as scope
    from grants
  )
  select case
    when exists (select 1 from scoped where scope = 'all') then 'all'
    when exists (select 1 from scoped where scope = 'team') then 'team'
    when exists (select 1 from scoped) then 'own'
    else null
  end;
$$;

commit;
