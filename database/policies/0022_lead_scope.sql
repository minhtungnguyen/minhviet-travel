-- 0022_lead_scope.sql
-- Purpose (CRM tháng 1, PR 1 = R2 of thiet-ke-vai-tro-phan-quyen):
-- lead visibility by scope. Owner decision 07/12/2026: "nhân viên sale chỉ
-- thấy khách của mình".
--
-- Scope of the caller for leads (widest wins across all their roles that
-- hold forms.submission.read):
--   'all'  role_scopes ALL / ORGANIZATION / BRAND / WEBSITE, or a role with
--          no role_scopes row whose default is "all" (every role except
--          SALES and SALES_MANAGER)
--   'team' role_scopes DEPARTMENT / BUSINESS_UNIT, or SALES_MANAGER default
--   'own'  role_scopes OWN / ASSIGNED, or SALES default
--
-- A lead is visible when the caller holds forms.submission.read AND:
--   scope 'all'                                   -> every lead
--   lead.assigned_to = caller                     -> own lead
--   scope 'team' and lead.department_id = caller's department
--   lead unassigned and setting leads.sales_can_claim_unassigned = true
--   (Admin → Cài đặt saves it at ORGANIZATION scope; GLOBAL also read)
--
-- Writes (UPDATE) need the lead to be visible before and after. Changing
-- assigned_to needs forms.submission.assign (new permission), except taking
-- an unassigned lead for oneself ("Nhận khách", trigger guard_lead_assignment):
-- so a sale works their own leads but cannot hand one to someone else or
-- drop it, and a read-all role without assign (e.g. OPS_MANAGER) can update
-- the stage but not reassign.
--
-- forms.submission.assign: SUPER_ADMIN, ADMIN, MANAGER, CEO, SALES_MANAGER
-- (the last two only where seeds/0031 already created them; re-running this
-- file after seeds/0031 grants them too).
--
-- Idempotent. Rollback:
--   drop trigger if exists guard_lead_assignment on form_submissions;
--   drop function if exists guard_lead_assignment();
--   drop policy if exists "staff_read_form_submissions" on form_submissions;
--   drop policy if exists "staff_update_form_submissions" on form_submissions;
--   create policy "staff_read_form_submissions" on form_submissions
--     for select to authenticated using (auth_has_permission('forms.submission.read'));
--   create policy "staff_update_form_submissions" on form_submissions
--     for update to authenticated
--     using (auth_has_permission('forms.submission.read'))
--     with check (auth_has_permission('forms.submission.read'));
--   drop function if exists list_lead_assignees();
--   drop function if exists auth_can_see_lead(uuid, uuid);
--   drop function if exists auth_lead_scope();
--   delete from role_permissions where permission_id in
--     (select id from permissions where key = 'forms.submission.assign');
--   delete from permissions where key = 'forms.submission.assign';

-- ---------------------------------------------------------------------------
-- Permission
-- ---------------------------------------------------------------------------
insert into permissions (key, module, action, description)
values ('forms.submission.assign', 'forms', 'assign', 'Giao / chuyển yêu cầu tư vấn cho nhân viên khác')
on conflict (key) do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r, permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'CEO', 'SALES_MANAGER')
  and p.key = 'forms.submission.assign'
on conflict (role_id, permission_id) do nothing;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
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

comment on function auth_lead_scope() is
  'Lead scope of the caller: all / team / own, or null when they cannot read leads. Widest of their roles holding forms.submission.read; default per role when no role_scopes row (SALES own, SALES_MANAGER team, others all).';

create or replace function auth_can_see_lead(lead_assigned_to uuid, lead_department_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  with me as (select auth_lead_scope() as scope)
  select case
    when (select scope from me) is null then false
    when (select scope from me) = 'all' then true
    when lead_assigned_to = (select auth.uid()) then true
    when (select scope from me) = 'team' and lead_department_id is not null and lead_department_id = (
      select ep.department_id from employee_profiles ep where ep.user_profile_id = (select auth.uid())
    ) then true
    when lead_assigned_to is null and coalesce((
      select (sv.value #>> '{}')::boolean
      from setting_values sv
      join setting_definitions sd on sd.id = sv.setting_definition_id
      where sd.key = 'leads.sales_can_claim_unassigned'
        and sv.scope_level in ('ORGANIZATION', 'GLOBAL')
        and jsonb_typeof(sv.value) = 'boolean'
      order by case sv.scope_level when 'ORGANIZATION' then 0 else 1 end
      limit 1
    ), false) then true
    else false
  end;
$$;

comment on function auth_can_see_lead(uuid, uuid) is
  'Row filter for form_submissions: may the caller see a lead with this assignee/department? See policies/0022 header.';

-- Staff a lead can be assigned to: everyone active who can read leads.
-- Names only (no email/phone). Empty for callers who cannot read leads.
create or replace function list_lead_assignees()
returns table (id uuid, display_name text)
language sql
security definer
set search_path = public
stable
as $$
  select distinct up.id, up.display_name
  from user_profiles up
  join user_roles ur on ur.user_profile_id = up.id
  join roles r on r.id = ur.role_id and r.status = 'ACTIVE'
  join role_permissions rp on rp.role_id = ur.role_id
  join permissions p on p.id = rp.permission_id and p.key = 'forms.submission.read'
  where up.deleted_at is null
    and up.account_status not in ('SUSPENDED', 'DISABLED', 'TERMINATED')
    and auth_has_permission('forms.submission.read')
  order by up.display_name;
$$;

comment on function list_lead_assignees() is
  'Id + display name of active staff who can work leads (assign dropdown, assignee filter, owner name on a lead). Empty for callers who cannot read leads.';

revoke execute on function auth_lead_scope() from public, anon;
revoke execute on function auth_can_see_lead(uuid, uuid) from public, anon;
revoke execute on function list_lead_assignees() from public, anon;
grant execute on function auth_lead_scope() to authenticated;
grant execute on function auth_can_see_lead(uuid, uuid) to authenticated;
grant execute on function list_lead_assignees() to authenticated;

-- ---------------------------------------------------------------------------
-- Policies on form_submissions (replace the 0003 pair)
-- ---------------------------------------------------------------------------
drop policy if exists "staff_read_form_submissions" on form_submissions;
drop policy if exists "staff_update_form_submissions" on form_submissions;

create policy "staff_read_form_submissions" on form_submissions
  for select to authenticated
  using (auth_has_permission('forms.submission.read') and auth_can_see_lead(assigned_to, department_id));

create policy "staff_update_form_submissions" on form_submissions
  for update to authenticated
  using (auth_has_permission('forms.submission.read') and auth_can_see_lead(assigned_to, department_id))
  with check (auth_has_permission('forms.submission.read') and auth_can_see_lead(assigned_to, department_id));

-- Who may change assigned_to (RLS cannot compare old and new values):
--   * holders of forms.submission.assign: anyone to anyone
--   * everyone else: only "claim" an unassigned lead for themself
-- Applies to end-user requests only (service role / SQL editor are trusted).
create or replace function guard_lead_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not rbac_is_end_user_request() then
    return new;
  end if;
  if new.assigned_to is distinct from old.assigned_to
     and not auth_has_permission('forms.submission.assign')
     and not (old.assigned_to is null and new.assigned_to = (select auth.uid())) then
    raise exception 'Bạn không có quyền giao khách cho người khác.' using errcode = '42501';
  end if;
  return new;
end $$;

revoke execute on function guard_lead_assignment() from public, anon;

drop trigger if exists guard_lead_assignment on form_submissions;
create trigger guard_lead_assignment
  before update of assigned_to on form_submissions
  for each row execute function guard_lead_assignment();
