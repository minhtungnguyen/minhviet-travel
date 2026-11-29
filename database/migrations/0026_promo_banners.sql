-- 0026_promo_banners.sql
-- Purpose: advertising banners that Minh Việt designs itself (own deals,
-- Du lịch Hải Phòng campaigns, partner promotions) and places on the site
-- from Admin → Banner quảng cáo, without code changes.
--
-- Additive only. Numbering: 0024 is taken by sprint7-tour-cms-mvp
-- (0024_ai_import.sql) and 0025 by the visa catalog, so this is 0026.
-- Reuses websites (0004) and set_updated_at() (0001).
--
-- Placements (where on the site a banner can appear):
--   HOME_TOP        homepage, strip under the core services
--   HOME_MIDDLE     homepage, strip in the middle of the page
--   SERVICE_TOP     right under the cover image of every service tab
--   NEWS_SIDEBAR    news article, right column
--   ARTICLE_INLINE  news article, under the article body
--   ABOVE_FOOTER    strip above the footer on every public page
--   POPUP           pop-up window
-- Several banners in one placement rotate in `position` order.

create type promo_banner_placement as enum (
  'HOME_TOP', 'HOME_MIDDLE', 'SERVICE_TOP', 'NEWS_SIDEBAR',
  'ARTICLE_INLINE', 'ABOVE_FOOTER', 'POPUP'
);

create table promo_banners (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  placement promo_banner_placement not null,
  -- Internal name shown in the admin list only.
  name text not null,
  -- Image URLs (Media library public URL or a /public path).
  image_desktop text not null,
  image_mobile text,
  alt text not null,
  link_url text not null,
  open_in_new_tab boolean not null default false,
  -- Paid or partner placement: shows a "Tài trợ" label and rel="sponsored".
  is_sponsored boolean not null default false,
  sponsor_name text,
  -- Appended to external links only (internal UTM would split analytics sessions).
  utm_source text,
  utm_medium text,
  utm_campaign text,
  -- Path prefixes the banner is limited to, e.g. {'/visa','/cruises'}.
  -- Empty = every page the placement appears on.
  target_paths text[] not null default '{}',
  starts_at timestamptz,
  ends_at timestamptz,
  position integer not null default 0,
  is_active boolean not null default true,
  view_count bigint not null default 0,
  click_count bigint not null default 0,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (ends_at is null or starts_at is null or ends_at > starts_at),
  check (link_url ~ '^(/|https?://)')
);
create trigger set_updated_at before update on promo_banners
  for each row execute function set_updated_at();
create index promo_banners_live_idx
  on promo_banners(website_id, placement, position) where deleted_at is null and is_active;

comment on table promo_banners is
  'Ad banners placed on the public site from Admin. Counters are bumped by track_promo_banner().';

-- View / click counters --------------------------------------------------------
-- Visitors are anonymous and cannot UPDATE the table, so the public site
-- calls this function. It only counts banners that are live right now, and
-- touches nothing but the two counters.
create or replace function track_promo_banner(p_id uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind = 'view' then
    update promo_banners set view_count = view_count + 1
    where id = p_id and is_active and deleted_at is null
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now());
  elsif p_kind = 'click' then
    update promo_banners set click_count = click_count + 1
    where id = p_id and is_active and deleted_at is null
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now());
  end if;
end;
$$;
