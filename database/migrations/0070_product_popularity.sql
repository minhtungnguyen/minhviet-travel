-- 0070_product_popularity.sql
-- Nhãn sản phẩm có số liệu thật: "Được đặt nhiều", "Được quan tâm nhiều",
-- "Xem nhiều" trên tour ghép, khách sạn, du thuyền, vé vui chơi
-- (owner approved all 3 steps 14/12/2026).
--
-- What this adds (additive only):
--   1. product_engagement_daily  one row per product × kind (view|interest) × day
--                                with the number of DIFFERENT visitors. No IP,
--                                no name, no phone: only counts.
--   2. product_engagement_seen   "this visitor was already counted today" so one
--                                person pressing 100 times counts once. Holds a
--                                salted hash only; the nightly job deletes rows
--                                older than 2 days.
--   3. product_popularity_tags   the tags computed each night (top N per group,
--                                only above the thresholds in Admin → Cài đặt).
--   4. form_submissions.product_type / product_key: which product a lead is
--      about. Filled automatically from source_url when the form is sent from
--      a product page (trigger below); staff can change it in Admin.
--   5. record_product_engagement(): atomic "count once per visitor per day".
--      Callable by the service role only (the public site writes through
--      /api/v1/public/product-engagement and the contact-click route).
--   6. product_tags.* settings (Admin → Cài đặt → Nhãn sản phẩm).
--
-- RLS and grants are in policies/0050_product_popularity_policies.sql.
-- The app keeps working before this file is applied (it ignores 42P01 /
-- 42883 / PGRST errors from these objects and shows no tag).
--
-- Rollback (run policies/0050 rollback first):
--   drop trigger if exists set_lead_product_from_source on form_submissions;
--   drop function if exists set_lead_product_from_source();
--   drop function if exists record_product_engagement(uuid, text, text, text, text);
--   drop function if exists product_ref_from_path(text);
--   drop table if exists product_popularity_tags, product_engagement_seen, product_engagement_daily;
--   alter table form_submissions drop constraint if exists form_submissions_product_ref_check;
--   drop index if exists form_submissions_product_idx;
--   alter table form_submissions drop column if exists product_type, drop column if exists product_key;
--   delete from setting_definitions where key like 'product\_tags.%';
--
-- Safe to re-run.

create table if not exists product_engagement_daily (
  website_id uuid not null references websites(id) on delete cascade,
  product_type text not null check (product_type in ('group_tour_international', 'group_tour_domestic', 'hotel', 'cruise', 'park')),
  product_key text not null check (char_length(product_key) between 1 and 160),
  kind text not null check (kind in ('view', 'interest')),
  day date not null,
  visitors integer not null default 0 check (visitors >= 0),
  primary key (website_id, product_type, product_key, kind, day)
);
create index if not exists product_engagement_daily_day_idx on product_engagement_daily(website_id, day desc);

create table if not exists product_engagement_seen (
  website_id uuid not null references websites(id) on delete cascade,
  product_type text not null,
  product_key text not null,
  kind text not null,
  day date not null,
  visitor_hash text not null check (char_length(visitor_hash) between 16 and 64),
  primary key (website_id, product_type, product_key, kind, day, visitor_hash)
);
create index if not exists product_engagement_seen_day_idx on product_engagement_seen(day);

create table if not exists product_popularity_tags (
  website_id uuid not null references websites(id) on delete cascade,
  product_type text not null check (product_type in ('group_tour_international', 'group_tour_domestic', 'hotel', 'cruise', 'park')),
  product_key text not null check (char_length(product_key) between 1 and 160),
  tag text not null check (tag in ('most_booked', 'most_interest', 'most_viewed')),
  label text not null check (char_length(label) between 1 and 40),
  rank smallint not null check (rank between 1 and 20),
  metric integer not null check (metric >= 0),
  computed_at timestamptz not null default now(),
  primary key (website_id, product_type, product_key)
);

alter table form_submissions
  add column if not exists product_type text,
  add column if not exists product_key text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'form_submissions_product_ref_check') then
    alter table form_submissions add constraint form_submissions_product_ref_check check (
      (product_type is null and product_key is null)
      or (product_type in ('group_tour_international', 'group_tour_domestic', 'hotel', 'cruise', 'park')
          and char_length(product_key) between 1 and 160)
    );
  end if;
end $$;
create index if not exists form_submissions_product_idx on form_submissions(website_id, product_type, product_key) where product_type is not null;

-- Same mapping as lib/product-tags/product-ref.ts (keep both in step).
create or replace function product_ref_from_path(p_path text)
returns table (product_type text, product_key text)
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := coalesce(p_path, '');
  m text[];
begin
  v := regexp_replace(v, '^https?://[^/]+', '');
  v := split_part(split_part(v, '#', 1), '?', 1);
  v := lower(v);
  m := regexp_match(v, '^/tour-ghep-quoc-te/([a-z0-9_-]{1,160})/?$');
  if m is not null and m[1] <> 'so-sanh' then product_type := 'group_tour_international'; product_key := m[1]; return next; return; end if;
  m := regexp_match(v, '^/tour-ghep-trong-nuoc/([a-z0-9_-]{1,160})/?$');
  if m is not null and m[1] <> 'so-sanh' then product_type := 'group_tour_domestic'; product_key := m[1]; return next; return; end if;
  m := regexp_match(v, '^/hotels/([a-z0-9_-]{1,160})/?$');
  if m is not null then product_type := 'hotel'; product_key := m[1]; return next; return; end if;
  m := regexp_match(v, '^/cruises/([a-z0-9_-]{1,160})/?$');
  if m is not null then product_type := 'cruise'; product_key := m[1]; return next; return; end if;
  m := regexp_match(v, '^/ve-vui-choi/([a-z0-9_-]{1,160})/([a-z0-9_-]{1,160})/?$');
  if m is not null and m[1] not in ('ket-qua', 'tat-ca', 'dat-doan') then product_type := 'park'; product_key := m[2]; return next; return; end if;
  return;
end;
$$;

-- Lead sent from a product page → remember the product (staff may change it).
create or replace function set_lead_product_from_source()
returns trigger
language plpgsql
set search_path = ''
as $$
declare r record;
begin
  if new.product_type is null and new.source_url is not null then
    select * into r from public.product_ref_from_path(new.source_url) limit 1;
    if found then
      new.product_type := r.product_type;
      new.product_key := r.product_key;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists set_lead_product_from_source on form_submissions;
create trigger set_lead_product_from_source
  before insert on form_submissions
  for each row execute function set_lead_product_from_source();

-- Back-fill leads already stored.
update form_submissions f
set product_type = r.product_type, product_key = r.product_key
from (
  select s.id, p.product_type, p.product_key
  from form_submissions s
  cross join lateral product_ref_from_path(s.source_url) p
  where s.product_type is null and s.source_url is not null
) r
where f.id = r.id;

-- Count a visitor once per product, kind and Vietnam day. Returns true when
-- this call added to the count.
create or replace function record_product_engagement(
  p_website_id uuid, p_product_type text, p_product_key text, p_kind text, p_visitor_hash text
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  d date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  n integer;
begin
  insert into public.product_engagement_seen (website_id, product_type, product_key, kind, day, visitor_hash)
  values (p_website_id, p_product_type, p_product_key, p_kind, d, p_visitor_hash)
  on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then
    return false;
  end if;
  insert into public.product_engagement_daily as e (website_id, product_type, product_key, kind, day, visitors)
  values (p_website_id, p_product_type, p_product_key, p_kind, d, 1)
  on conflict (website_id, product_type, product_key, kind, day)
  do update set visitors = e.visitors + 1;
  return true;
end;
$$;

insert into setting_definitions (key, namespace, value_type, default_value, description, is_secret, visibility)
values
  ('product_tags.enabled', 'product_tags', 'BOOLEAN', 'true'::jsonb, 'Bật/tắt nhãn "Được đặt nhiều / Được quan tâm nhiều / Xem nhiều" trên web.', false, 'INTERNAL'),
  ('product_tags.top_n', 'product_tags', 'NUMBER', '3'::jsonb, 'Mỗi nhóm sản phẩm gắn nhãn cho tối đa bao nhiêu sản phẩm (mặc định 3).', false, 'INTERNAL'),
  ('product_tags.booked_min', 'product_tags', 'NUMBER', '3'::jsonb, '"Được đặt nhiều": số đơn chốt tối thiểu (mỗi số điện thoại tính 1 lần).', false, 'INTERNAL'),
  ('product_tags.booked_days', 'product_tags', 'NUMBER', '90'::jsonb, '"Được đặt nhiều": tính trong bao nhiêu ngày gần nhất.', false, 'INTERNAL'),
  ('product_tags.interest_min', 'product_tags', 'NUMBER', '5'::jsonb, '"Được quan tâm nhiều": số khách khác nhau tối thiểu đã bấm liên hệ, gửi form báo giá hoặc bấm Đặt vé.', false, 'INTERNAL'),
  ('product_tags.interest_days', 'product_tags', 'NUMBER', '30'::jsonb, '"Được quan tâm nhiều": tính trong bao nhiêu ngày gần nhất.', false, 'INTERNAL'),
  ('product_tags.views_min', 'product_tags', 'NUMBER', '30'::jsonb, '"Xem nhiều": số lượt xem tối thiểu (mỗi khách mỗi ngày tính 1 lần).', false, 'INTERNAL'),
  ('product_tags.views_days', 'product_tags', 'NUMBER', '30'::jsonb, '"Xem nhiều": tính trong bao nhiêu ngày gần nhất.', false, 'INTERNAL'),
  ('product_tags.label_most_booked', 'product_tags', 'STRING', '"Được đặt nhiều"'::jsonb, 'Chữ hiện trên nhãn đơn chốt nhiều.', false, 'INTERNAL'),
  ('product_tags.label_most_interest', 'product_tags', 'STRING', '"Được quan tâm nhiều"'::jsonb, 'Chữ hiện trên nhãn được liên hệ nhiều.', false, 'INTERNAL'),
  ('product_tags.label_most_viewed', 'product_tags', 'STRING', '"Xem nhiều"'::jsonb, 'Chữ hiện trên nhãn xem nhiều.', false, 'INTERNAL')
on conflict (key) do nothing;
