-- rollback_policies_0041.sql
-- Undoes policies/0041_mfa_aal2_enforcement.sql: puts back the function bodies
-- from policies/0007, 0001 and 0022, then drops auth_mfa_ok(). The web server
-- keeps asking for the code; only the database check goes away.

begin;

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
  where user_profile_id = auth.uid() and status = 'ACTIVE';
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
  where user_profile_id = auth.uid() and status = 'ACTIVE';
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

drop function if exists auth_mfa_ok();

commit;
