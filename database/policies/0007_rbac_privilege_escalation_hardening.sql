-- 0007_rbac_privilege_escalation_hardening.sql
-- Purpose: close the RBAC privilege-escalation paths found in the
-- 2026-11-29 production health audit. Every one of them was reachable by
-- calling PostgREST directly with a normal user JWT, i.e. without going
-- through AccessControlService (whose self-assign check therefore was the
-- only line of defence):
--
--   1. user_roles: any holder of `user.manage` could INSERT a SUPER_ADMIN
--      row for themselves ("staff_write_user_roles" was FOR ALL with only a
--      permission check).
--   2. role_permissions / permissions / roles: any holder of `role.manage`
--      could attach `user.manage`/`role.manage` (or anything else) to a role
--      they hold, or rename permission keys, and so grant themselves any
--      permission.
--   3. auth_has_permission() ignored user_profiles.account_status and
--      roles.status: a SUSPENDED/DISABLED/TERMINATED user kept every RLS
--      right until their JWT expired (up to the JWT lifetime), and an
--      INACTIVE role still granted its permissions.
--   4. user_profiles "self_update_profile" let a user UPDATE every column of
--      their own row, including account_status and deleted_at, so a
--      suspended user could reactivate themselves.
--   5. The ADMIN role was seeded with every permission, i.e. it was
--      SUPER_ADMIN in all but name (including `role.manage`).
--
-- Why this lives in database/policies/ and not database/migrations/:
-- docs/database/migration-strategy.md applies policies AFTER all
-- migrations, and policies/0001 + 0003 `create or replace`/`create` the
-- vulnerable objects. A file in migrations/ would be silently undone on a
-- fresh environment. As the last policies file, this one wins in both a
-- fresh apply and an incremental apply on top of the live database.
--
-- Idempotent: safe to run more than once (drop ... if exists / create or
-- replace / on conflict). The only data changes are at the bottom: grant
-- SUPER_ADMIN/ADMIN the permission keys they were meant to have, then take
-- role.manage away from ADMIN.
--
-- Rules after this file (enforced in the database, not only in the
-- service layer):
--   R1  Nobody can add or remove a role on their own account.
--   R2  A non-SUPER_ADMIN can only grant/revoke a role whose permissions
--       are a subset of their own ("you cannot hand out what you do not
--       hold"). SUPER_ADMIN can only be granted/revoked by a SUPER_ADMIN.
--   R3  Follows from R1 + R2: removing a SUPER_ADMIN (role row, status or
--       profile) takes an ACTIVE SUPER_ADMIN who is not the target, so at
--       least one active SUPER_ADMIN (the caller) always remains.
--   R4  Role definitions: system roles (is_system) and the permission
--       catalog can only be changed by a SUPER_ADMIN; role.manage holders
--       can only edit non-system roles they do not hold themselves, and
--       can only attach permissions they hold.
--   R5  No RLS right for a suspended/disabled/terminated/soft-deleted
--       account, nor through an INACTIVE/ARCHIVED role.
--   R6  A user cannot change their own account_status/deleted_at or
--       delete their own profile; only a SUPER_ADMIN can change the status
--       of, or delete, a SUPER_ADMIN's profile.
--
-- The R6 trigger applies only to requests made as the `anon`/`authenticated`
-- Postgres roles (PostgREST with a user JWT). The service role, the SQL
-- editor and migrations are trusted maintenance paths: RLS does not apply
-- to them and neither does that trigger.

-- ---------------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------------

-- Mirrors DISABLED_ACCOUNT_STATUSES in shared/auth/guards.ts so the
-- database and resolveActor() agree on who is "disabled".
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

-- Does `profile_id` (any user, not the caller) hold SUPER_ADMIN?
create or replace function user_is_super_admin(profile_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from user_roles ur
    join roles r on r.id = ur.role_id
    where ur.user_profile_id = profile_id and r.key = 'SUPER_ADMIN'
  );
$$;

-- R2: may the caller grant/revoke `target_role_id` to/from someone else?
create or replace function auth_can_grant_role(target_role_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    auth_has_role('SUPER_ADMIN')
    or (
      auth_has_permission('user.manage')
      and exists (select 1 from roles r where r.id = target_role_id and r.key <> 'SUPER_ADMIN')
      and not exists (
        select 1
        from role_permissions rp
        join permissions p on p.id = rp.permission_id
        where rp.role_id = target_role_id
          and not auth_has_permission(p.key)
      )
    );
$$;

-- R4: may the caller edit the definition (row or grants) of `target_role_id`?
create or replace function auth_can_manage_role(target_role_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    auth_has_role('SUPER_ADMIN')
    or (
      auth_has_permission('role.manage')
      and exists (
        select 1 from roles r
        where r.id = target_role_id and not r.is_system and r.key <> 'SUPER_ADMIN'
      )
      and not exists (
        select 1
        from user_roles ur
        where ur.role_id = target_role_id and ur.user_profile_id = (select auth.uid())
      )
    );
$$;

comment on function auth_is_active_account() is
  'True if auth.uid() has a non-deleted profile whose account_status is not SUSPENDED/DISABLED/TERMINATED (same list as shared/auth/guards.ts).';
comment on function auth_has_permission(text) is
  'True if the current auth.uid() is an active account holding an ACTIVE role that grants the given permission key, at ANY scope. Fine-grained scope checks happen in the service layer (shared/auth/session.ts).';
comment on function auth_has_role(text) is
  'True if the current auth.uid() is an active account holding the given ACTIVE role key.';
comment on function user_is_super_admin(uuid) is
  'True if the given user profile holds the SUPER_ADMIN role (regardless of account status).';
comment on function auth_can_grant_role(uuid) is
  'R2: SUPER_ADMIN may grant any role; otherwise user.manage holders may grant only non-SUPER_ADMIN roles whose permissions they all hold.';
comment on function auth_can_manage_role(uuid) is
  'R4: SUPER_ADMIN may edit any role; otherwise role.manage holders may edit only non-system roles they do not hold.';

-- Helper functions are only meant to be called from RLS policies and
-- triggers. They reveal nothing beyond what the caller can already read,
-- but anon has no business calling them.
revoke execute on function auth_is_active_account() from public, anon;
revoke execute on function auth_has_role(text) from public, anon;
revoke execute on function user_is_super_admin(uuid) from public, anon;
revoke execute on function auth_can_grant_role(uuid) from public, anon;
revoke execute on function auth_can_manage_role(uuid) from public, anon;
grant execute on function auth_is_active_account() to authenticated;
grant execute on function auth_has_role(text) to authenticated;
grant execute on function user_is_super_admin(uuid) to authenticated;
grant execute on function auth_can_grant_role(uuid) to authenticated;
grant execute on function auth_can_manage_role(uuid) to authenticated;

-- True when the current statement runs as an end-user PostgREST role.
-- Reads the `role` GUC (set by PostgREST's `set local role ...`) rather
-- than current_user, because current_user inside the SECURITY DEFINER
-- trigger functions below is always the function owner.
create or replace function rbac_is_end_user_request()
returns boolean
language sql
stable
as $$
  select coalesce(current_setting('role', true), 'none') in ('anon', 'authenticated');
$$;

-- ---------------------------------------------------------------------------
-- user_roles (R1, R2)
-- ---------------------------------------------------------------------------

drop policy if exists "staff_write_user_roles" on user_roles;
drop policy if exists "staff_insert_user_roles" on user_roles;
drop policy if exists "staff_delete_user_roles" on user_roles;

create policy "staff_insert_user_roles" on user_roles
  for insert to authenticated
  with check (
    user_profile_id <> (select auth.uid())
    and created_by = (select auth.uid())
    and auth_can_grant_role(role_id)
  );

create policy "staff_delete_user_roles" on user_roles
  for delete to authenticated
  using (
    user_profile_id <> (select auth.uid())
    and auth_can_grant_role(role_id)
  );
-- No UPDATE policy on purpose: changing role_id/user_profile_id in place
-- would sidestep the insert check. Revoke + assign instead.

-- ---------------------------------------------------------------------------
-- role_scopes: follows the user_role it belongs to (R1, R2)
-- ---------------------------------------------------------------------------

drop policy if exists "staff_write_role_scopes" on role_scopes;
create policy "staff_write_role_scopes" on role_scopes
  for all to authenticated
  using (exists (
    select 1 from user_roles ur
    where ur.id = role_scopes.user_role_id
      and ur.user_profile_id <> (select auth.uid())
      and auth_can_grant_role(ur.role_id)
  ))
  with check (exists (
    select 1 from user_roles ur
    where ur.id = role_scopes.user_role_id
      and ur.user_profile_id <> (select auth.uid())
      and auth_can_grant_role(ur.role_id)
  ));

-- ---------------------------------------------------------------------------
-- Role definitions (R4)
-- ---------------------------------------------------------------------------

drop policy if exists "staff_write_roles" on roles;
drop policy if exists "staff_insert_roles" on roles;
drop policy if exists "staff_update_roles" on roles;
drop policy if exists "staff_delete_roles" on roles;

create policy "staff_insert_roles" on roles
  for insert to authenticated
  with check (
    auth_has_role('SUPER_ADMIN')
    or (auth_has_permission('role.manage') and not is_system and key <> 'SUPER_ADMIN')
  );
create policy "staff_update_roles" on roles
  for update to authenticated
  using (auth_can_manage_role(id))
  with check (
    auth_has_role('SUPER_ADMIN')
    or (not is_system and key <> 'SUPER_ADMIN')
  );
create policy "staff_delete_roles" on roles
  for delete to authenticated
  using (auth_can_manage_role(id));

-- Permission catalog: code-defined (seeds/0003_rbac.sql); renaming a key
-- would silently re-point every grant of it, so SUPER_ADMIN only.
drop policy if exists "staff_write_permissions" on permissions;
create policy "staff_write_permissions" on permissions
  for all to authenticated
  using (auth_has_role('SUPER_ADMIN'))
  with check (auth_has_role('SUPER_ADMIN'));

drop policy if exists "staff_write_role_permissions" on role_permissions;
drop policy if exists "staff_insert_role_permissions" on role_permissions;
drop policy if exists "staff_delete_role_permissions" on role_permissions;

create policy "staff_insert_role_permissions" on role_permissions
  for insert to authenticated
  with check (
    auth_can_manage_role(role_id)
    and (
      auth_has_role('SUPER_ADMIN')
      or exists (
        select 1 from permissions p
        where p.id = role_permissions.permission_id and auth_has_permission(p.key)
      )
    )
  );
create policy "staff_delete_role_permissions" on role_permissions
  for delete to authenticated
  using (auth_can_manage_role(role_id));
-- No UPDATE policy: re-pointing a grant row is revoke + grant.

-- ---------------------------------------------------------------------------
-- user_profiles (R6)
-- ---------------------------------------------------------------------------

create or replace function guard_user_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := (select auth.uid());
begin
  if not rbac_is_end_user_request() then
    return coalesce(new, old);
  end if;

  if tg_op = 'DELETE' then
    if old.id = caller then
      raise exception 'You cannot delete your own profile' using errcode = '42501';
    end if;
    if user_is_super_admin(old.id) and not auth_has_role('SUPER_ADMIN') then
      raise exception 'Only a SUPER_ADMIN can delete a SUPER_ADMIN profile' using errcode = '42501';
    end if;
    return old;
  end if;

  if new.id is distinct from old.id then
    raise exception 'user_profiles.id cannot be changed' using errcode = '42501';
  end if;

  if new.account_status is distinct from old.account_status
     or new.deleted_at is distinct from old.deleted_at then
    if old.id = caller then
      raise exception 'You cannot change your own account status' using errcode = '42501';
    end if;
    if user_is_super_admin(old.id) and not auth_has_role('SUPER_ADMIN') then
      raise exception 'Only a SUPER_ADMIN can change the status of a SUPER_ADMIN' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_user_profile_privileged_columns on user_profiles;
create trigger guard_user_profile_privileged_columns
  before update or delete on user_profiles
  for each row execute function guard_user_profile_privileged_columns();

-- ---------------------------------------------------------------------------
-- ADMIN role: no longer an alias of SUPER_ADMIN (finding 5)
-- ---------------------------------------------------------------------------
-- ADMIN keeps every operational permission, including user.manage (so it
-- can still run the Users screen), but loses role.manage: changing what a
-- role can do is a SUPER_ADMIN-only action. Combined with R2, an ADMIN can
-- no longer grant SUPER_ADMIN or any role carrying role.manage.
-- seeds/0003_rbac.sql is updated to match for fresh environments.
--
-- Backfill: seeds/0003 cross-joins SUPER_ADMIN/ADMIN with the permissions
-- that existed at that moment, so keys added by later seeds
-- (attraction_ticket.* in seeds/0006 + 0008) were never granted to them,
-- although those seeds say they were. Re-grant here so SUPER_ADMIN really
-- holds every permission and ADMIN every permission except role.manage.
-- Without it, R2 would stop an ADMIN from granting MARKETING/MANAGER
-- (roles that hold attraction_ticket.* keys the ADMIN lacks).
insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r cross join permissions p
where r.key = 'SUPER_ADMIN'
   or (r.key = 'ADMIN' and p.key <> all(array[
         'role.manage',
         -- Sensitive keys (seeds/0031) stay SUPER_ADMIN-only on ADMIN's side.
         'finance.cost.read', 'finance.cost.update', 'quote.discount.approve',
         'customer.export', 'campaign.send', 'integration.manage',
         -- Giá vốn tour ghép (seeds/0052): only SUPER_ADMIN, CEO, CHIEF_ACCOUNTANT, ACCOUNTANT.
         'group_tour.cost.read', 'group_tour.cost.update',
         -- AI Import R2 (seeds/0051): đăng ngay khi thiếu thông tin / tự duyệt file mình tải lên.
         'ai_import.accept_incomplete', 'ai_import.self_approve',
         -- Ngăn khóa nhà cung cấp (seeds/0054): giá TA, chính sách bán hàng, hợp đồng.
         'supplier.rates.read'
       ]))
on conflict do nothing;

delete from role_permissions rp
using roles r, permissions p
where rp.role_id = r.id
  and rp.permission_id = p.id
  and r.key = 'ADMIN'
  and p.key = 'role.manage';
