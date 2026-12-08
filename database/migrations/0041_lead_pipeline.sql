-- 0041_lead_pipeline.sql
-- Purpose (CRM tháng 2, PR 1): a fuller sales pipeline on form_submissions.
--
--   sales_stage        two new steps between "contacted" and the end:
--                        new → contacted → quoted → negotiating → won | lost
--                      The keys stay English and fixed (code, reports and the
--                      reminder job rely on won/lost); the labels people see
--                      are settings, editable in Admin → Cài đặt → Yêu cầu tư vấn.
--   stage_changed_at   when the stage last changed (stamped by trigger)
--   lost_reason        why the customer did not buy (one of the reasons in the
--                      setting leads.lost_reasons, or free text), required by
--                      policies/0026 when a lead moves to "lost"
--   lost_note          optional detail, max 500 characters
--
--   lead_deal_values   estimated value of the deal (VND), one row per lead.
--                      Kept OUT of form_submissions on purpose: RLS is per row,
--                      not per column, and only CEO / Trưởng phòng KD / quản trị
--                      may see money (owner's decision 08/12/2026). RLS in
--                      policies/0026_lead_pipeline_policies.sql.
--
-- Settings (namespace leads, INTERNAL, Admin → Cài đặt → Yêu cầu tư vấn):
--   leads.stage_label_<stage>  label of each step (6 keys)
--   leads.lost_reasons         reasons offered when a lead is "lost",
--                              separated by ";"
--
-- Additive only: existing rows keep their stage; old code keeps working
-- (it only writes new/contacted/won/lost, which stay valid).
--
-- Rollback (policies/0026 rollback first; rows in quoted/negotiating must be
-- moved back first or the old check fails):
--   update form_submissions set sales_stage = 'contacted' where sales_stage in ('quoted', 'negotiating');
--   alter table form_submissions drop constraint if exists form_submissions_sales_stage_check;
--   alter table form_submissions add constraint form_submissions_sales_stage_check
--     check (sales_stage in ('new', 'contacted', 'won', 'lost'));
--   drop trigger if exists stamp_lead_stage_change on form_submissions;
--   drop function if exists stamp_lead_stage_change();
--   drop table if exists lead_deal_values;
--   alter table form_submissions drop column if exists stage_changed_at,
--     drop column if exists lost_reason, drop column if exists lost_note;
--   delete from setting_definitions where key like 'leads.stage_label_%' or key = 'leads.lost_reasons';

alter table form_submissions drop constraint if exists form_submissions_sales_stage_check;
alter table form_submissions
  add constraint form_submissions_sales_stage_check
  check (sales_stage in ('new', 'contacted', 'quoted', 'negotiating', 'won', 'lost'));

alter table form_submissions
  add column if not exists stage_changed_at timestamptz,
  add column if not exists lost_reason text check (lost_reason is null or char_length(lost_reason) between 1 and 120),
  add column if not exists lost_note text check (lost_note is null or char_length(lost_note) <= 500);

create or replace function stamp_lead_stage_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.sales_stage is distinct from old.sales_stage then
    new.stage_changed_at := now();
    -- Leaving "lost" clears the reason, so a reopened lead does not keep it.
    if new.sales_stage <> 'lost' then
      new.lost_reason := null;
      new.lost_note := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists stamp_lead_stage_change on form_submissions;
create trigger stamp_lead_stage_change
  before insert or update of sales_stage on form_submissions
  for each row execute function stamp_lead_stage_change();

create table if not exists lead_deal_values (
  submission_id uuid primary key references form_submissions(id) on delete cascade,
  estimated_value bigint not null check (estimated_value >= 0 and estimated_value <= 100000000000),
  currency text not null default 'VND' check (currency = 'VND'),
  updated_by uuid references user_profiles(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);
alter table lead_deal_values enable row level security;

create or replace function touch_lead_deal_value()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

drop trigger if exists touch_lead_deal_value on lead_deal_values;
create trigger touch_lead_deal_value
  before insert or update on lead_deal_values
  for each row execute function touch_lead_deal_value();

insert into setting_definitions (key, namespace, value_type, default_value, description, is_secret, visibility)
values
  ('leads.stage_label_new', 'leads', 'STRING', '"Mới"'::jsonb, 'Tên bước 1 của phễu bán hàng (khách vừa gửi yêu cầu).', false, 'INTERNAL'),
  ('leads.stage_label_contacted', 'leads', 'STRING', '"Đã liên hệ"'::jsonb, 'Tên bước 2 của phễu bán hàng (đã gọi/nhắn cho khách).', false, 'INTERNAL'),
  ('leads.stage_label_quoted', 'leads', 'STRING', '"Đã gửi báo giá"'::jsonb, 'Tên bước 3 của phễu bán hàng.', false, 'INTERNAL'),
  ('leads.stage_label_negotiating', 'leads', 'STRING', '"Đang thương lượng"'::jsonb, 'Tên bước 4 của phễu bán hàng.', false, 'INTERNAL'),
  ('leads.stage_label_won', 'leads', 'STRING', '"Đã chốt"'::jsonb, 'Tên bước khách đã mua / đã chốt.', false, 'INTERNAL'),
  ('leads.stage_label_lost', 'leads', 'STRING', '"Khách không mua"'::jsonb, 'Tên bước khách không mua (từ chối, không sử dụng dịch vụ, hủy đơn).', false, 'INTERNAL'),
  ('leads.lost_reasons', 'leads', 'STRING',
    '"Giá cao; Lịch trình bận nên thay đổi; Bên khác giá tốt hơn; Không liên lạc được; Khách hủy đơn; Khác"'::jsonb,
    'Các lý do chọn khi khách không mua, cách nhau bằng dấu chấm phẩy (;).', false, 'INTERNAL')
on conflict (key) do nothing;
