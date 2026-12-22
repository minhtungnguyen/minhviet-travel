-- 0042_ai_control_sales_assistant_policies.sql
-- RLS for database/migrations/0059_ai_control_sales_assistant.sql.
-- Permissions (seeded in database/seeds/0068_ai_control_sales_assistant.sql):
--   ai_hub.control        bật/tắt từng AI, dừng tất cả AI, xem sổ ghi của mọi AI
--   sales_assistant.run   dùng Trợ lý bán hàng
--
-- A salesperson sees only their own requests; a sales manager sees their
-- department's; people who may read every lead see all of them (same scope
-- rule as leads, policies/0022). No anon access, no DELETE for anybody.
--
-- Rollback:
--   drop policy if exists "ai_switches_read" on ai_switches;
--   drop policy if exists "ai_switches_insert" on ai_switches;
--   drop policy if exists "ai_switches_update" on ai_switches;
--   drop policy if exists "ai_runs_read" on ai_runs;
--   drop policy if exists "sales_assist_read" on sales_assist_requests;
--   drop policy if exists "sales_assist_update_own" on sales_assist_requests;
--   drop function if exists auth_can_see_sales_request(uuid);

revoke all on ai_switches, ai_runs, sales_assist_requests from anon, authenticated;
grant select, insert, update on ai_switches to authenticated;
grant select on ai_runs, sales_assist_requests to authenticated;
-- What the AI produced cannot be rewritten by a signed-in user.
grant update (final_message, sent_at, sent_channel, rating) on sales_assist_requests to authenticated;

create or replace function auth_can_see_sales_request(request_owner uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select case
    when request_owner = (select auth.uid()) then true
    when auth_lead_scope() = 'all' then true
    when auth_lead_scope() = 'team' then exists (
      select 1
      from employee_profiles me
      join employee_profiles them on them.department_id = me.department_id
      where me.user_profile_id = (select auth.uid()) and them.user_profile_id = request_owner
    )
    else false
  end;
$$;

revoke execute on function auth_can_see_sales_request(uuid) from public, anon;
grant execute on function auth_can_see_sales_request(uuid) to authenticated;

drop policy if exists "ai_switches_read" on ai_switches;
create policy "ai_switches_read" on ai_switches
  for select to authenticated
  using (website_id in (select auth_user_website_ids()));

drop policy if exists "ai_switches_insert" on ai_switches;
create policy "ai_switches_insert" on ai_switches
  for insert to authenticated
  with check (auth_has_permission('ai_hub.control') and website_id in (select auth_user_website_ids()));

drop policy if exists "ai_switches_update" on ai_switches;
create policy "ai_switches_update" on ai_switches
  for update to authenticated
  using (auth_has_permission('ai_hub.control') and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('ai_hub.control') and website_id in (select auth_user_website_ids()));

drop policy if exists "ai_runs_read" on ai_runs;
create policy "ai_runs_read" on ai_runs
  for select to authenticated
  using (
    website_id in (select auth_user_website_ids())
    and (
      auth_has_permission('ai_hub.control')
      or (worker_key = 'ai-sale' and auth_has_permission('sales_assistant.run') and auth_can_see_sales_request(created_by))
    )
  );

drop policy if exists "sales_assist_read" on sales_assist_requests;
create policy "sales_assist_read" on sales_assist_requests
  for select to authenticated
  using (
    auth_has_permission('sales_assistant.run')
    and website_id in (select auth_user_website_ids())
    and auth_can_see_sales_request(created_by)
  );

drop policy if exists "sales_assist_update_own" on sales_assist_requests;
create policy "sales_assist_update_own" on sales_assist_requests
  for update to authenticated
  using (
    auth_has_permission('sales_assistant.run')
    and website_id in (select auth_user_website_ids())
    and created_by = (select auth.uid())
  )
  with check (created_by = (select auth.uid()));
