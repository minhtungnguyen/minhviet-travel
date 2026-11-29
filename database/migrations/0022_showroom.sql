-- 0022_showroom.sql
-- Purpose: "Showroom" for the Du thuyền (/cruises) and Khách sạn (/hotels)
-- tabs. Each cruise or hotel is a display page with a gallery, amenities,
-- cabins/room types, itinerary or location, and a "Nhận báo giá" call to
-- action. There is deliberately NO price column: prices change by season
-- and group size, and the business wants every visitor to ask for a quote.
--
-- Additive only. Numbering: 0020/0021 belong to the Content Hub
-- (branch claude/project-thread-fi6on7, already on prod), so this starts
-- at 0022.
--
-- Reuses: websites (0004), cms_lifecycle_status + entity_status (0002),
-- set_updated_at() (0001). Images are plain URLs (Media library public
-- URL or a /public path) inside `gallery`, so no new storage bucket.
--
-- The jsonb columns are validated by Zod in
-- modules/showroom/schemas/showroom.schema.ts on write (admin) and on
-- read (public pages); the CHECKs below only guard the top-level type.

create type showroom_kind as enum ('CRUISE', 'HOTEL');

-- Areas ---------------------------------------------------------------------
-- Cruises: the bay a ship sails in (Vịnh Hạ Long, Vịnh Lan Hạ, ...).
-- Hotels: a destination (Cát Bà, Hạ Long, ...) grouped by `region`
-- (Miền Bắc / Miền Trung / Miền Nam).
create table showroom_areas (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  kind showroom_kind not null,
  slug text not null,
  name text not null,
  region text,
  description text,
  -- Wide photo for the area banner on the listing (path under /public or https URL).
  cover_image text,
  position integer not null default 0,
  status entity_status not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on showroom_areas
  for each row execute function set_updated_at();
create unique index showroom_areas_website_kind_slug_idx
  on showroom_areas(website_id, kind, lower(slug));

-- Items (one row per cruise ship or hotel) -----------------------------------
create table showroom_items (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  kind showroom_kind not null,
  area_id uuid not null references showroom_areas(id) on delete restrict,
  slug text not null,
  name text not null,
  tagline text,
  summary text not null,
  description text,
  class_label text,
  facts jsonb not null default '[]'::jsonb,
  amenities jsonb not null default '[]'::jsonb,
  room_types jsonb not null default '[]'::jsonb,
  itinerary jsonb not null default '[]'::jsonb,
  location jsonb not null default '{}'::jsonb,
  gallery jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  -- Staff-only: which figures still need confirming with the supplier.
  -- Not exposed by the public API (column-level grant below).
  verification_note text,
  is_featured boolean not null default false,
  position integer not null default 0,
  status cms_lifecycle_status not null default 'DRAFT',
  seo_title text,
  seo_description text,
  published_at timestamptz,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (jsonb_typeof(facts) = 'array'),
  check (jsonb_typeof(amenities) = 'array'),
  check (jsonb_typeof(room_types) = 'array'),
  check (jsonb_typeof(itinerary) = 'array'),
  check (jsonb_typeof(location) = 'object'),
  check (jsonb_typeof(gallery) = 'array'),
  check (jsonb_typeof(sources) = 'array'),
  -- The showroom only uses three of the six CMS lifecycle states.
  check (status in ('DRAFT', 'PUBLISHED', 'ARCHIVED'))
);
create trigger set_updated_at before update on showroom_items
  for each row execute function set_updated_at();
create unique index showroom_items_website_kind_slug_idx
  on showroom_items(website_id, kind, lower(slug)) where deleted_at is null;
create index showroom_items_public_listing_idx
  on showroom_items(website_id, kind, status, position) where deleted_at is null;
create index showroom_items_area_id_idx on showroom_items(area_id);

comment on table showroom_items is
  'Cruise ships and hotels shown on /cruises and /hotels. No price by design: every CTA asks for a quote.';
comment on column showroom_items.verification_note is
  'Internal only. Figures that still need supplier confirmation. Never rendered on the public site.';
