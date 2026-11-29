-- 0025_visa_catalog.sql
-- Purpose: make the "Tất cả visa Minh Việt nhận làm" catalogue and the
-- "Visa và thủ tục cho người nước ngoài" band on /visa editable in the
-- Admin (Admin → Danh mục visa) instead of hardcoded in
-- lib/visa/visa-catalog.ts.
--
-- One row per entry:
--   kind = 'COUNTRY'           a country card (region, visa types, stay,
--                              processing time, where to apply, photo)
--   kind = 'FOREIGNER_SERVICE' a service for foreigners coming to Việt Nam
--                              (e-visa, thẻ tạm trú, gia hạn, fast track)
--
-- There is deliberately NO price and NO supplier column: Minh Việt works
-- through an upstream partner whose name and agent prices are internal
-- and must never reach the public site. Every card asks for a quote.
--
-- Additive only. Numbering: 0020-0024 are taken on other branches
-- (Content Hub, showroom, CMS sprints), so this starts at 0025. Depends
-- only on websites (0004), entity_status (0002) and set_updated_at() (0001).
--
-- `services` is validated by Zod in lib/visa/visa-catalog-schema.ts on
-- write (admin) and on read (public page); the CHECK only guards its type.
-- Until this migration is applied the page keeps using the copy in code.

create table visa_catalog_entries (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  kind text not null,
  slug text not null,
  -- Country name, or the service title for FOREIGNER_SERVICE.
  name text not null,
  -- COUNTRY only: one of the region ids in lib/visa/visa-catalog.ts.
  region text,
  processing text,
  apply_note text,
  -- FOREIGNER_SERVICE: short description shown under the title.
  summary text,
  -- [{ "name": "Visa du lịch 1 lần", "stay": "Lưu trú tối đa 15 ngày" }]
  services jsonb not null default '[]'::jsonb,
  -- Path under /public or a Media library https URL; empty = colour card.
  image_src text,
  image_alt text,
  is_evisa boolean not null default false,
  position integer not null default 0,
  status entity_status not null default 'ACTIVE',
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind in ('COUNTRY', 'FOREIGNER_SERVICE')),
  check (jsonb_typeof(services) = 'array'),
  check (
    kind <> 'COUNTRY'
    or region in ('dong-a', 'dong-nam-a-nam-a', 'chau-au', 'chau-my', 'chau-dai-duong', 'trung-dong', 'chau-phi')
  )
);
create trigger set_updated_at before update on visa_catalog_entries
  for each row execute function set_updated_at();
create unique index visa_catalog_entries_website_kind_slug_idx
  on visa_catalog_entries(website_id, kind, lower(slug));
create index visa_catalog_entries_public_idx
  on visa_catalog_entries(website_id, kind, status, position);

comment on table visa_catalog_entries is
  'Visa catalogue on /visa (countries + services for foreigners). No price or supplier column by design: every card asks for a quote.';
