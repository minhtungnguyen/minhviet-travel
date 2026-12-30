-- 0082_work_items.sql
-- Purpose: Admin → "Lời hứa & việc cần làm" (owner chose "Thử 3 nhóm, máy chủ
-- riêng" 31/12/2026, step 1 of the Zalo group note taker). A lead has ONE
-- next_action (0036); this table holds the many promises, tasks, new needs and
-- complaints around it, and those that belong to no lead yet.
--
--   source         manual (typed by staff) now; pasted_chat and zalo_group are
--                  for the next steps, so the same board serves all three
--   source_label   where it was said: "Nhóm Zalo đoàn Sapa 15/1", "Gọi điện"
--   quote          the original sentence. Not editable afterwards (policies/0056):
--                  it is the evidence when people remember it differently
--   reminded_for   the due time the "sắp đến hạn" alert was already sent for
--
-- Nothing is deleted: status 'cancelled' hides a row. Deleting a lead (data
-- removal request) deletes its rows too, like lead_interactions.
--
-- When a lead changes hands, its open rows that belonged to the previous
-- person follow the lead, so a promise is not left with someone who no longer
-- has the customer.
--
-- Additive only. RLS in policies/0056: run both, the table is closed without it.
--
-- Rollback (policies/0056 rollback first, then):
--   drop trigger if exists work_items_follow_lead on form_submissions;
--   drop function if exists work_items_follow_lead();
--   drop table if exists work_items;
--   drop function if exists work_items_touch();

create table if not exists work_items (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  kind text not null default 'promise' check (kind in ('promise', 'task', 'need', 'complaint')),
  title text not null check (length(btrim(title)) between 1 and 300),
  quote text check (quote is null or length(quote) <= 2000),
  customer_name text check (customer_name is null or length(customer_name) <= 200),
  submission_id uuid references form_submissions(id) on delete cascade,
  source text not null default 'manual' check (source in ('manual', 'pasted_chat', 'zalo_group')),
  source_label text check (source_label is null or length(source_label) <= 120),
  due_at timestamptz,
  assigned_to uuid references user_profiles(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  result_note text check (result_note is null or length(result_note) <= 500),
  closed_at timestamptz,
  closed_by uuid references user_profiles(id) on delete set null,
  reminded_for timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references user_profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table work_items enable row level security;

comment on table work_items is 'Lời hứa, việc cần làm, nhu cầu mới, khiếu nại. Nhiều dòng cho một yêu cầu tư vấn, hoặc chưa gắn khách nào.';

create index if not exists work_items_open_idx on work_items(website_id, due_at) where status = 'open';
create index if not exists work_items_submission_idx on work_items(submission_id) where submission_id is not null;
create index if not exists work_items_assignee_idx on work_items(assigned_to) where status = 'open';

-- updated_at, and who closed it and when (never taken from the browser).
create or replace function work_items_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  if new.status = 'open' then
    new.closed_at := null;
    new.closed_by := null;
  elsif tg_op = 'INSERT' or old.status is distinct from new.status then
    new.closed_at := now();
    new.closed_by := (select auth.uid());
  end if;
  return new;
end $$;

drop trigger if exists work_items_touch on work_items;
create trigger work_items_touch before insert or update on work_items
  for each row execute function work_items_touch();

create or replace function work_items_follow_lead()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update work_items
     set assigned_to = new.assigned_to
   where submission_id = new.id
     and status = 'open'
     and assigned_to is not distinct from old.assigned_to;
  return null;
end $$;

revoke execute on function work_items_follow_lead() from public, anon, authenticated;

drop trigger if exists work_items_follow_lead on form_submissions;
create trigger work_items_follow_lead
  after update of assigned_to on form_submissions
  for each row when (old.assigned_to is distinct from new.assigned_to)
  execute function work_items_follow_lead();
