-- 0035_lead_assignment.sql
-- Purpose (CRM tháng 1, PR 1 = R2 of thiet-ke-vai-tro-phan-quyen):
-- every lead (form_submissions row) gets an owner ("người phụ trách").
--
--   assigned_to    the staff member who handles the lead (null = not yet
--                  assigned, waits in the "Chưa giao" box)
--   assigned_at    when it was last (re)assigned
--   assigned_by    who assigned it
--   department_id  the assignee's department at assignment time, for the
--                  "team" scope (Trưởng phòng KD sees their department)
--
-- The RLS that uses these columns is in policies/0022_lead_scope.sql.
-- This file is additive only: no existing column or row changes, the app
-- keeps working before it is applied.
--
-- Also adds:
--   * permission_scope_level value 'DEPARTMENT' (role_scopes row meaning
--     "my department", used by policies/0022). Enum values cannot be
--     dropped; the rollback below leaves it in place, which is harmless.
--   * setting 'leads.sales_can_claim_unassigned' (BOOLEAN, Admin → Cài đặt →
--     Yêu cầu tư vấn): who sees unassigned leads.
--       false (default) = only people with scope "all" (CEO, Quản trị) see and assign
--       true            = own-scope sale also sees them and can take one ("Nhận khách")
--
-- Rollback (run in this order, policies/0022 rollback first):
--   drop trigger if exists stamp_lead_assignment on form_submissions;
--   drop function if exists stamp_lead_assignment();
--   drop index if exists form_submissions_assigned_idx;
--   alter table form_submissions
--     drop column if exists assigned_to, drop column if exists assigned_at,
--     drop column if exists assigned_by, drop column if exists department_id;
--   delete from setting_definitions where key = 'leads.sales_can_claim_unassigned';

alter type permission_scope_level add value if not exists 'DEPARTMENT';

alter table form_submissions
  add column if not exists assigned_to uuid references user_profiles(id) on delete set null,
  add column if not exists assigned_at timestamptz,
  add column if not exists assigned_by uuid references user_profiles(id) on delete set null,
  add column if not exists department_id uuid references departments(id) on delete set null;

-- "My leads, newest first" and the assignee filter.
create index if not exists form_submissions_assigned_idx
  on form_submissions(website_id, assigned_to, submitted_at desc);

-- Stamp assigned_at / assigned_by / department_id whenever assigned_to
-- changes, so the app cannot forget and a sale cannot fake them.
-- security definer: it reads employee_profiles, which a sale cannot read.
create or replace function stamp_lead_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to then
    if new.assigned_to is null then
      new.assigned_at := null;
      new.assigned_by := null;
      new.department_id := null;
    else
      new.assigned_at := now();
      new.assigned_by := coalesce(auth.uid(), new.assigned_by);
      new.department_id := (
        select ep.department_id from employee_profiles ep where ep.user_profile_id = new.assigned_to
      );
    end if;
  elsif tg_op = 'UPDATE' then
    -- Not a reassignment: keep the stamps as they were.
    new.assigned_at := old.assigned_at;
    new.assigned_by := old.assigned_by;
    new.department_id := old.department_id;
  end if;
  return new;
end $$;

revoke execute on function stamp_lead_assignment() from public, anon;

drop trigger if exists stamp_lead_assignment on form_submissions;
create trigger stamp_lead_assignment
  before insert or update on form_submissions
  for each row execute function stamp_lead_assignment();

insert into setting_definitions (key, namespace, value_type, default_value, description, is_secret, visibility)
values (
  'leads.sales_can_claim_unassigned',
  'leads',
  'BOOLEAN',
  'false'::jsonb,
  'Bật: nhân viên kinh doanh cũng thấy khách chưa giao và bấm "Nhận khách" (ai nhận trước thì của người đó). Tắt (mặc định): chỉ CEO/Quản trị thấy khách chưa giao và giao cho nhân viên.',
  false,
  'INTERNAL'
)
on conflict (key) do nothing;
