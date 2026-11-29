-- 0028_partners.sql
-- Purpose: one list of partner brands (airlines, hotels, cruises,
-- restaurants, transport, attractions...) with their logos, managed in
-- Admin → Đối tác. Feeds the homepage logo strip, the About page partner
-- rows and any service page that shows partner logos.
--
-- Additive only. Numbering: 0027 is the lead attribution migration.
-- Reuses websites (0004) and set_updated_at() (0001).

create type partner_category as enum (
  'AIRLINE', 'HOTEL', 'CRUISE', 'RESTAURANT', 'TRANSPORT', 'ATTRACTION', 'INSURANCE', 'OTHER'
);

create table partners (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  name text not null,
  category partner_category not null,
  -- Logo image (Media library public URL or a /public path). Empty = the
  -- site shows the brand name as a text tile until a logo is uploaded.
  logo_url text,
  website_url text,
  -- Shown in the homepage strip (the About page shows every active partner).
  show_on_home boolean not null default true,
  position integer not null default 0,
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (logo_url is null or logo_url ~ '^(/|https?://)'),
  check (website_url is null or website_url ~ '^https?://')
);
create trigger set_updated_at before update on partners
  for each row execute function set_updated_at();
create unique index partners_website_name_idx on partners(website_id, lower(name)) where deleted_at is null;
create index partners_live_idx on partners(website_id, category, position) where deleted_at is null and is_active;
