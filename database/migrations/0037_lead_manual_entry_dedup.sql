-- 0037_lead_manual_entry_dedup.sql
-- Purpose (CRM tháng 1, PR 3):
--  1. "Tạo khách từ chat cá nhân": staff type in a customer who wrote to their
--     personal Zalo/Facebook. Form key 'manual-entry' per website; the row
--     records who typed it (created_by) and a source label such as
--     "Zalo cá nhân - Lan" (source_label).
--  2. Chống trùng: normalized phone/email columns for lookups, and
--     duplicate_of to mark a lead as merged into an older one. Nothing is
--     ever deleted: a merged lead stays, hidden from the working tabs.
--
-- Additive only. Rollback (policies/0024 rollback first):
--   drop index if exists form_submissions_phone_norm_idx;
--   drop index if exists form_submissions_email_norm_idx;
--   alter table form_submissions
--     drop column if exists phone_normalized, drop column if exists email_normalized,
--     drop column if exists duplicate_of, drop column if exists merged_at,
--     drop column if exists merged_by, drop column if exists created_by,
--     drop column if exists source_label;
--   delete from forms f where f.key = 'manual-entry'
--     and not exists (select 1 from form_submissions s where s.form_id = f.id);

alter table form_submissions
  -- 0912 345 678 / +84 912345678 / 84912345678 -> 0912345678
  add column if not exists phone_normalized text generated always as (
    case
      when regexp_replace(phone, '\D', '', 'g') ~ '^84[0-9]{9}$' then '0' || substr(regexp_replace(phone, '\D', '', 'g'), 3)
      else regexp_replace(phone, '\D', '', 'g')
    end
  ) stored,
  add column if not exists email_normalized text generated always as (nullif(lower(btrim(email)), '')) stored,
  add column if not exists duplicate_of uuid references form_submissions(id) on delete set null,
  add column if not exists merged_at timestamptz,
  add column if not exists merged_by uuid references user_profiles(id) on delete set null,
  add column if not exists created_by uuid references user_profiles(id) on delete set null,
  add column if not exists source_label text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'form_submissions_source_label_len_check') then
    alter table form_submissions
      add constraint form_submissions_source_label_len_check check (source_label is null or char_length(source_label) <= 120);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'form_submissions_not_self_duplicate_check') then
    alter table form_submissions
      add constraint form_submissions_not_self_duplicate_check check (duplicate_of is null or duplicate_of <> id);
  end if;
end $$;

create index if not exists form_submissions_phone_norm_idx on form_submissions(website_id, phone_normalized);
create index if not exists form_submissions_email_norm_idx on form_submissions(website_id, email_normalized) where email_normalized is not null;

insert into forms (website_id, key, name, status)
select w.id, 'manual-entry', 'Nhập tay từ chat cá nhân', 'ACTIVE'
from websites w
where not exists (select 1 from forms f where f.website_id = w.id and lower(f.key) = 'manual-entry');
