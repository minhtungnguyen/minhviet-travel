-- 0026_lead_pipeline_policies.sql
-- RLS and guards for the CRM tháng 2 pipeline (migrations/0041).
--
-- 1. Permission sales.deal_value.manage = see and edit the estimated value
--    of a deal (lead_deal_values) and the money totals on the pipeline.
--    Owner's decision 08/12/2026: only CEO, Trưởng phòng kinh doanh and
--    system administrators (SUPER_ADMIN, ADMIN). A sale (SALES) or Điều hành
--    sees the stage but never the amount.
-- 2. lead_deal_values: read/write only with that permission AND only for a
--    lead the caller can see (the EXISTS runs with the caller's rights, so
--    form_submissions' RLS from policies/0022 applies: own / team / all).
-- 3. guard_lead_lost_reason: moving a lead to "lost" needs a reason, and a
--    reason can only be stored on a "lost" lead.
-- 4. lead_pipeline_config(): labels of the 6 steps and the list of lost
--    reasons (settings from migrations/0041), resolved ORGANIZATION >
--    GLOBAL > default, for anyone who can read leads. INTERNAL settings are
--    otherwise not readable by sales staff.
--
-- Idempotent. Rollback:
--   drop policy if exists "staff_read_lead_deal_values" on lead_deal_values;
--   drop policy if exists "staff_write_lead_deal_values" on lead_deal_values;
--   drop trigger if exists guard_lead_lost_reason on form_submissions;
--   drop function if exists guard_lead_lost_reason();
--   drop function if exists lead_pipeline_config();
--   delete from role_permissions where permission_id in (select id from permissions where key = 'sales.deal_value.manage');
--   delete from permissions where key = 'sales.deal_value.manage';

insert into permissions (key, module, action, description)
values ('sales.deal_value.manage', 'sales', 'manage', 'Xem và sửa giá trị dự kiến, doanh số của khách')
on conflict (key) do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r, permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'CEO', 'SALES_MANAGER')
  and p.key = 'sales.deal_value.manage'
on conflict (role_id, permission_id) do nothing;

drop policy if exists "staff_read_lead_deal_values" on lead_deal_values;
drop policy if exists "staff_write_lead_deal_values" on lead_deal_values;

create policy "staff_read_lead_deal_values" on lead_deal_values
  for select to authenticated
  using (
    auth_has_permission('sales.deal_value.manage')
    and exists (select 1 from form_submissions s where s.id = lead_deal_values.submission_id)
  );

-- insert / update / delete: same rule.
create policy "staff_write_lead_deal_values" on lead_deal_values
  for all to authenticated
  using (
    auth_has_permission('sales.deal_value.manage')
    and exists (select 1 from form_submissions s where s.id = lead_deal_values.submission_id)
  )
  with check (
    auth_has_permission('sales.deal_value.manage')
    and exists (select 1 from form_submissions s where s.id = lead_deal_values.submission_id)
  );

create or replace function guard_lead_lost_reason()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.sales_stage = 'lost' then
    if new.lost_reason is null or btrim(new.lost_reason) = '' then
      -- Only on the move into "lost": old rows that were already lost
      -- before this rule keep working when something else is edited.
      if tg_op = 'INSERT' or old.sales_stage is distinct from 'lost' then
        raise exception 'Cần chọn lý do khi chuyển khách sang bước khách không mua.' using errcode = '23514';
      end if;
    end if;
  elsif (new.lost_reason is not null or new.lost_note is not null)
    and (tg_op = 'INSERT' or new.lost_reason is distinct from old.lost_reason or new.lost_note is distinct from old.lost_note) then
    raise exception 'Lý do không mua chỉ ghi cho khách ở bước khách không mua.' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- BEFORE triggers run in name order, so this runs BEFORE
-- stamp_lead_stage_change ("guard" < "stamp"). Reopening a lost lead keeps
-- the old reason until that trigger clears it, so a reason on a non-lost row
-- is only rejected when it is being written, not when it is carried over.
drop trigger if exists guard_lead_lost_reason on form_submissions;
create trigger guard_lead_lost_reason
  before insert or update of sales_stage, lost_reason, lost_note on form_submissions
  for each row
  when (new.sales_stage = 'lost' or new.lost_reason is not null or new.lost_note is not null)
  execute function guard_lead_lost_reason();

create or replace function lead_pipeline_config()
returns table (key text, value text)
language sql
security definer
set search_path = public
stable
as $$
  select sd.key,
    coalesce(
      (select sv.value #>> '{}'
       from setting_values sv
       where sv.setting_definition_id = sd.id
         and sv.scope_level in ('ORGANIZATION', 'GLOBAL')
         and jsonb_typeof(sv.value) = 'string'
       order by case sv.scope_level when 'ORGANIZATION' then 0 else 1 end
       limit 1),
      sd.default_value #>> '{}'
    )
  from setting_definitions sd
  where (sd.key like 'leads.stage\_label\_%' or sd.key = 'leads.lost_reasons')
    and auth_has_permission('forms.submission.read');
$$;

comment on function lead_pipeline_config() is
  'Stage labels and lost reasons for Admin → Yêu cầu tư vấn (settings leads.stage_label_* and leads.lost_reasons). Empty for callers who cannot read leads.';

revoke execute on function lead_pipeline_config() from public, anon;
grant execute on function lead_pipeline_config() to authenticated;
