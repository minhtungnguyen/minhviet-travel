-- 0031_group_tours.sql
-- Purpose: "Tour ghép" (scheduled group tours that individual travellers
-- join), shown on /tour-ghep-quoc-te and /tour-ghep-trong-nuoc and in the
-- two homepage sections of the same names.
--
-- Two tables:
--   group_tours            one row per programme (itinerary, inclusions,
--                          transport, hotel class, photos...)
--   group_tour_departures  one row per departure date with its own prices
--                          and status. A tour can have any number of dates,
--                          weeks or many months ahead; the public site only
--                          shows dates that are today or later.
--
-- Separate from the legacy demo tours in lib/site-data.ts (/tour/[slug]),
-- which are static code and are left untouched.
--
-- Additive only. Numbering: 0030 is the Storage buckets migration
-- (PR #20), so this starts at 0031.
--
-- Reuses: websites (0004), cms_lifecycle_status (0002), set_updated_at()
-- (0001). Images are plain URLs (Media Library public URL or a /public
-- path) inside `gallery`, like the showroom (0022).
--
-- jsonb columns are validated by Zod in
-- modules/group-tours/schemas/group-tour.schema.ts on write (admin, bulk
-- import) and on read (public pages); the CHECKs below only guard the
-- top-level type.

create type group_tour_market as enum ('INTERNATIONAL', 'DOMESTIC');
create type group_tour_departure_status as enum ('OPEN', 'LIMITED', 'FULL', 'CANCELLED');

-- Tours ---------------------------------------------------------------------
create table group_tours (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  market group_tour_market not null,
  -- Minh Việt's own tour code (e.g. "MV-JP-0318"). Public. Optional.
  -- Also the natural key the bulk import matches on when present.
  code text,
  slug text not null,
  name text not null,
  -- Route line under the name: "Hà Nội – Osaka – Kyoto – Núi Phú Sĩ – Tokyo".
  route text,
  summary text not null,
  duration_days smallint not null check (duration_days between 1 and 60),
  duration_nights smallint not null check (duration_nights between 0 and 60),
  -- Where the group sets off from (filter "Khởi hành từ"): Hà Nội, Hải Phòng...
  departure_cities text[] not null default '{}',
  -- International: "Đông Bắc Á", "Trung Quốc & Hồng Kông"... Domestic:
  -- "Miền Bắc", "Miền Trung", "Miền Nam". Free text so the AI import can
  -- add new regions without a migration; the site groups by exact value.
  region text not null,
  countries text[] not null default '{}',
  destinations text[] not null default '{}',
  -- Themes / seasons staff pick: "Hoa anh đào", "Trượt tuyết", "Tết"...
  -- The calendar season (Xuân/Hạ/Thu/Đông) is derived from departure dates.
  themes text[] not null default '{}',
  -- FLIGHT / TRAIN / BUS / CRUISE (several allowed).
  transport_modes text[] not null default '{}',
  -- Main carrier as shown to customers: "Vietnam Airlines", "Shenzhen Airlines".
  carrier text,
  -- Flight legs etc.: [{ "code": "VN348", "from": "HAN", "to": "NGO", "departTime": "00:15", "arriveTime": "06:30", "note": "..." }]
  transport_legs jsonb not null default '[]'::jsonb,
  transport_note text,
  hotel_stars_min smallint check (hotel_stars_min between 1 and 5),
  hotel_stars_max smallint check (hotel_stars_max between 1 and 5),
  -- "Licheng Ruixuan Hotel hoặc tương đương", hotel list...
  hotel_note text,
  -- "Áp dụng cho đoàn ghép từ 25 khách".
  group_size_note text,
  -- Shown when a departure has no single-room price of its own.
  single_supplement_note text,
  -- Repeating departures: { "pattern": "DAILY"|"WEEKLY", "weekdays": [5], "priceAdult": 3150000,
  -- "priceChildNote": "75% giá người lớn", "note": "..." }. Null = only the dated departures.
  recurrence jsonb,
  -- Price per hotel class: [{ "label": "Khách sạn 3 sao phố", "priceAdult": 1950000, "note": "..." }]
  price_options jsonb not null default '[]'::jsonb,
  highlights jsonb not null default '[]'::jsonb,
  -- [{ "day": 1, "title": "...", "meals": "Trưa, tối", "description": "...", "overnight": "..." }]
  itinerary jsonb not null default '[]'::jsonb,
  includes jsonb not null default '[]'::jsonb,
  excludes jsonb not null default '[]'::jsonb,
  -- Child / infant pricing rules as text lines.
  child_policy jsonb not null default '[]'::jsonb,
  -- Shopping stops, visa, health, passport... as text lines.
  notes jsonb not null default '[]'::jsonb,
  cancellation_policy jsonb not null default '[]'::jsonb,
  gallery jsonb not null default '[]'::jsonb,
  -- Staff-only: what still needs confirming, where the data came from.
  -- Not exposed by the public API (column-level grant in policies 0017).
  internal_note text,
  -- Staff-only: the file or import batch the tour came from.
  source_ref text,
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
  check (duration_nights <= duration_days + 1), -- 2N3Đ: overnight bus both ways
  check (hotel_stars_max is null or hotel_stars_min is null or hotel_stars_max >= hotel_stars_min),
  check (jsonb_typeof(transport_legs) = 'array'),
  check (jsonb_typeof(highlights) = 'array'),
  check (jsonb_typeof(itinerary) = 'array'),
  check (jsonb_typeof(includes) = 'array'),
  check (jsonb_typeof(excludes) = 'array'),
  check (jsonb_typeof(child_policy) = 'array'),
  check (jsonb_typeof(notes) = 'array'),
  check (jsonb_typeof(cancellation_policy) = 'array'),
  check (jsonb_typeof(gallery) = 'array'),
  -- Same three of the six CMS lifecycle states as the showroom.
  check (status in ('DRAFT', 'PUBLISHED', 'ARCHIVED'))
);
create trigger set_updated_at before update on group_tours
  for each row execute function set_updated_at();
create unique index group_tours_website_market_slug_idx
  on group_tours(website_id, market, lower(slug)) where deleted_at is null;
create unique index group_tours_website_code_idx
  on group_tours(website_id, lower(code)) where deleted_at is null and code is not null;
create index group_tours_public_listing_idx
  on group_tours(website_id, market, status, position) where deleted_at is null;

comment on table group_tours is
  'Tour ghép programmes for /tour-ghep-quoc-te and /tour-ghep-trong-nuoc. Departure dates live in group_tour_departures.';
comment on column group_tours.internal_note is
  'Internal only. Never rendered on the public site.';

-- Departures ----------------------------------------------------------------
-- Prices are retail VND per guest. null = "Liên hệ báo giá" for that date.
-- Child/infant prices may be a fixed amount or, when the supplier quotes a
-- percentage, a label such as "90% giá người lớn" (price_*_note).
create table group_tour_departures (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references group_tours(id) on delete cascade,
  departure_date date not null,
  -- Optional: defaults on the site to departure_date + duration_days - 1.
  return_date date,
  price_adult bigint check (price_adult is null or price_adult >= 0),
  price_child bigint check (price_child is null or price_child >= 0),
  price_child_note text,
  price_infant bigint check (price_infant is null or price_infant >= 0),
  price_infant_note text,
  single_supplement bigint check (single_supplement is null or single_supplement >= 0),
  seats_total integer check (seats_total is null or seats_total >= 0),
  seats_available integer check (seats_available is null or seats_available >= 0),
  status group_tour_departure_status not null default 'OPEN',
  -- Public note for this date: "Mùng 4 Tết", "Đêm 2 ngủ tại Thâm Quyến"...
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (return_date is null or return_date >= departure_date),
  check (seats_available is null or seats_total is null or seats_available <= seats_total)
);
create trigger set_updated_at before update on group_tour_departures
  for each row execute function set_updated_at();
create unique index group_tour_departures_tour_date_idx
  on group_tour_departures(tour_id, departure_date);
create index group_tour_departures_date_idx
  on group_tour_departures(departure_date);

comment on table group_tour_departures is
  'Departure dates of a tour ghép, each with its own retail prices and status. The site hides dates before today.';
