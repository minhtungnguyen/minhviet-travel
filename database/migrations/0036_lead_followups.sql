-- 0036_lead_followups.sql
-- Purpose (CRM tháng 1, PR 2): what happens next with each lead.
--
-- form_submissions gets:
--   next_action         "Bước tiếp theo" (e.g. "Gọi lại báo giá Sapa")
--   next_action_due_at  its deadline; past = "Quá hạn" in Admin, reminders in PR 5
--   last_contacted_at   last call / Zalo / email / meeting logged (set by trigger)
--
-- lead_interactions: the timeline of a lead. One row per call, Zalo chat,
-- email, meeting or note; append-only for staff (no edit, no delete), so the
-- history can be trusted. Visibility follows the lead (policies/0023).
--
-- Additive only; the app keeps working before this is applied.
--
-- Rollback (policies/0023 rollback first):
--   drop trigger if exists touch_lead_last_contacted on lead_interactions;
--   drop function if exists touch_lead_last_contacted();
--   drop table if exists lead_interactions;
--   drop index if exists form_submissions_next_action_due_idx;
--   alter table form_submissions drop constraint if exists form_submissions_next_action_len_check;
--   alter table form_submissions
--     drop column if exists next_action, drop column if exists next_action_due_at,
--     drop column if exists last_contacted_at;

alter table form_submissions
  add column if not exists next_action text,
  add column if not exists next_action_due_at timestamptz,
  add column if not exists last_contacted_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'form_submissions_next_action_len_check') then
    alter table form_submissions
      add constraint form_submissions_next_action_len_check check (next_action is null or char_length(next_action) <= 300);
  end if;
end $$;

-- "Quá hạn / đến hạn hôm nay" list and the reminder job (PR 5).
create index if not exists form_submissions_next_action_due_idx
  on form_submissions(website_id, next_action_due_at)
  where next_action_due_at is not null;

create table if not exists lead_interactions (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references form_submissions(id) on delete cascade,
  kind text not null check (kind in ('call', 'zalo', 'email', 'meeting', 'note')),
  body text not null check (char_length(body) between 1 and 4000),
  created_by uuid references user_profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists lead_interactions_submission_idx on lead_interactions(submission_id, created_at desc);

alter table lead_interactions enable row level security;

-- A logged contact (not a plain note) updates the lead's last_contacted_at.
-- security definer: the author may be a sale whose UPDATE rights are
-- narrower than this one column write.
create or replace function touch_lead_last_contacted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kind <> 'note' then
    update form_submissions
      set last_contacted_at = greatest(coalesce(last_contacted_at, new.created_at), new.created_at)
      where id = new.submission_id;
  end if;
  return new;
end $$;

revoke execute on function touch_lead_last_contacted() from public, anon;

drop trigger if exists touch_lead_last_contacted on lead_interactions;
create trigger touch_lead_last_contacted
  after insert on lead_interactions
  for each row execute function touch_lead_last_contacted();
