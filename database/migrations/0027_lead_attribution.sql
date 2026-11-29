-- 0027_lead_attribution.sql
-- Purpose (Đợt 1): know where every lead came from and which contact
-- button visitors press.
--
-- 1. form_submissions (the leads table) gets:
--    - first_channel / last_channel: google_search, google_maps,
--      facebook, zalo, tiktok, direct, other (lib/attribution/attribution.ts)
--    - first_touch / last_touch: the full touch (utm_*, click id name,
--      referrer, landing path, time), 30-day window
--    - page_title: heading of the page the form was sent from
--    - sales_stage: new / contacted / won / lost (sales pipeline; the
--      existing `status` enum stays the processing/spam status)
--    - is_read: for the unread badge in Admin (Đợt 3)
--    utm_*, referrer, source_url and anonymous_session_id already exist
--    (0011_forms.sql) and are now filled from the last touch.
-- 2. contact_click_events: one row per press on Zalo / Gọi / Messenger /
--    Chỉ đường, written only by the server (service role).
--
-- Safe to re-run (if not exists everywhere). Additive only: no existing
-- column or row is changed. The app keeps working before this is applied
-- (it retries the insert without these columns).

alter table form_submissions
  add column if not exists first_channel text,
  add column if not exists last_channel text,
  add column if not exists first_touch jsonb,
  add column if not exists last_touch jsonb,
  add column if not exists page_title text,
  add column if not exists sales_stage text not null default 'new',
  add column if not exists is_read boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'form_submissions_sales_stage_check') then
    alter table form_submissions
      add constraint form_submissions_sales_stage_check check (sales_stage in ('new', 'contacted', 'won', 'lost'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'form_submissions_channel_check') then
    alter table form_submissions
      add constraint form_submissions_channel_check check (
        (first_channel is null or first_channel in ('google_search', 'google_maps', 'facebook', 'zalo', 'tiktok', 'direct', 'other'))
        and (last_channel is null or last_channel in ('google_search', 'google_maps', 'facebook', 'zalo', 'tiktok', 'direct', 'other'))
      );
  end if;
end $$;

-- "Leads by channel this month" and the unread badge.
create index if not exists form_submissions_last_channel_submitted_idx
  on form_submissions(website_id, last_channel, submitted_at desc);
create index if not exists form_submissions_unread_idx
  on form_submissions(website_id, submitted_at desc) where is_read = false;

create table if not exists contact_click_events (
  id uuid primary key default gen_random_uuid(),
  website_id uuid references websites(id) on delete cascade,
  channel text not null check (channel in ('zalo', 'phone', 'messenger', 'map', 'contact_form')),
  page_path text not null,
  page_title text,
  first_channel text,
  last_channel text,
  session_id text,
  created_at timestamptz not null default now()
);

create index if not exists contact_click_events_created_idx on contact_click_events(created_at desc);
create index if not exists contact_click_events_page_idx on contact_click_events(page_path, created_at desc);

-- No anon policy: the public site writes through /api/track/contact-click
-- with the service role (same rule as form_submissions, see
-- database/policies/0003). Staff who can read leads can read clicks.
alter table contact_click_events enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'contact_click_events' and policyname = 'staff_read_contact_click_events') then
    create policy "staff_read_contact_click_events" on contact_click_events
      for select to authenticated using (auth_has_permission('forms.submission.read'));
  end if;
end $$;
