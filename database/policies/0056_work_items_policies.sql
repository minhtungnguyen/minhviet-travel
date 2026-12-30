-- 0056_work_items_policies.sql
-- Purpose: RLS for database/migrations/0082_work_items.sql. No new permission:
-- whoever works leads (forms.submission.read) works this board, with the same
-- scope as policies/0022.
--
-- A row is visible when the caller holds forms.submission.read AND one of:
--   it is assigned to them, or they wrote it
--   its lead is visible to them
--   their lead scope is 'all'
--   their lead scope is 'team' and the assignee is in their department
-- So a sale never sees another sale's promises; an unassigned row without a
-- lead is seen by its writer and by managers, who hand it out.
--
-- Giving a row to someone else needs forms.submission.assign; anyone may take
-- an unassigned row they can see. Nobody deletes. After saving, the quote,
-- source, lead and writer cannot be changed (column grants).
--
-- Staff may only write source manual / pasted_chat: 'zalo_group' rows will come
-- from the server, so nobody can type a row that looks machine-recorded.
--
-- Idempotent. Rollback:
--   drop trigger if exists work_items_guard on work_items;
--   drop function if exists work_items_guard();
--   drop policy if exists "work_items_read" on work_items;
--   drop policy if exists "work_items_insert" on work_items;
--   drop policy if exists "work_items_update" on work_items;
--   drop function if exists auth_can_see_work_item(uuid, uuid, uuid);

create or replace function auth_can_see_work_item(p_submission uuid, p_assigned uuid, p_created uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select case
    when p_assigned = (select auth.uid()) or p_created = (select auth.uid()) then true
    when auth_lead_scope() = 'all' then true
    when p_submission is not null and exists (
      select 1 from form_submissions f where f.id = p_submission and auth_can_see_lead(f.assigned_to, f.department_id)
    ) then true
    when auth_lead_scope() = 'team' and p_assigned is not null then exists (
      select 1
      from employee_profiles mine
      join employee_profiles theirs on theirs.department_id = mine.department_id
      where mine.user_profile_id = (select auth.uid()) and theirs.user_profile_id = p_assigned
    )
    else false
  end;
$$;

comment on function auth_can_see_work_item(uuid, uuid, uuid) is
  'Row filter for work_items (lead, assignee, writer). See policies/0056 header.';

revoke execute on function auth_can_see_work_item(uuid, uuid, uuid) from public, anon;
grant execute on function auth_can_see_work_item(uuid, uuid, uuid) to authenticated;

alter table work_items enable row level security;
revoke all on work_items from anon, authenticated;
grant select on work_items to authenticated;
grant insert (website_id, kind, title, quote, customer_name, submission_id, source, source_label, due_at, assigned_to) on work_items to authenticated;
grant update (kind, title, customer_name, due_at, assigned_to, status, result_note) on work_items to authenticated;

drop policy if exists "work_items_read" on work_items;
create policy "work_items_read" on work_items
  for select to authenticated
  using (
    (select auth_has_permission('forms.submission.read'))
    and website_id in (select auth_user_website_ids())
    and auth_can_see_work_item(submission_id, assigned_to, created_by)
  );

-- The lead sub-select runs under the caller's own RLS on form_submissions.
drop policy if exists "work_items_insert" on work_items;
create policy "work_items_insert" on work_items
  for insert to authenticated
  with check (
    (select auth_has_permission('forms.submission.read'))
    and website_id in (select auth_user_website_ids())
    and created_by = (select auth.uid())
    and source in ('manual', 'pasted_chat')
    and status = 'open'
    and (submission_id is null or exists (
      select 1 from form_submissions f where f.id = submission_id and f.website_id = work_items.website_id
    ))
  );

drop policy if exists "work_items_update" on work_items;
create policy "work_items_update" on work_items
  for update to authenticated
  using (
    (select auth_has_permission('forms.submission.read'))
    and website_id in (select auth_user_website_ids())
    and auth_can_see_work_item(submission_id, assigned_to, created_by)
  )
  with check (
    (select auth_has_permission('forms.submission.read'))
    and website_id in (select auth_user_website_ids())
    and auth_can_see_work_item(submission_id, assigned_to, created_by)
  );

-- Who may choose the assignee (same rule as guard_lead_assignment, 0022).
-- pg_trigger_depth() > 1: the row is following its lead (0082), and the lead
-- guard has already checked that change.
create or replace function work_items_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  before_id uuid := null;
begin
  if not rbac_is_end_user_request() or pg_trigger_depth() > 1 then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    before_id := old.assigned_to;
  end if;
  if new.assigned_to is distinct from before_id
     and not auth_has_permission('forms.submission.assign')
     and not (before_id is null and new.assigned_to = (select auth.uid())) then
    raise exception 'Bạn không có quyền giao việc cho người khác.' using errcode = '42501';
  end if;
  return new;
end $$;

revoke execute on function work_items_guard() from public, anon, authenticated;

drop trigger if exists work_items_guard on work_items;
create trigger work_items_guard before insert or update of assigned_to on work_items
  for each row execute function work_items_guard();
