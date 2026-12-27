-- 0062_group_tour_pickups.sql
-- Purpose (điểm đón tour ghép, owner 27/12/2026): one tour can pick guests up
-- at several places on its route (Hải Phòng, Hải Dương, Hà Nội, cửa khẩu...),
-- each with its own time and a surcharge OR a discount.
--   1. pickup_areas: khu vực đón dùng chung (bộ lọc "Đón khách tại"). Familiar
--      names (Hải Dương, Hưng Yên...) even after the 2025 province merger.
--   2. pickup_places: danh mục địa điểm đón dùng chung. Fix an address once,
--      every tour using it follows.
--   3. group_tour_pickups: the pickup points of a tour, in route order. Fields
--      the supplier has not confirmed stay empty / CONTACT; the website then
--      says "Liên hệ Minh Việt Travel" (owner 27/12).
--   4. group_tour_pickup_costs: chênh lệch giá vốn theo điểm đón. Separate
--      table, only group_tour.cost.* may read it (same rule as group_tour_costs).
--
-- group_tours.departure_cities is untouched. Additive only.
-- RLS in policies/0044, data of the current tours in seeds/0069.
--
-- Rollback (policies/0044 rollback first, then):
--   drop table if exists group_tour_pickup_costs;
--   drop table if exists group_tour_pickups;
--   drop table if exists pickup_places;
--   drop table if exists pickup_areas;
--   drop function if exists group_tour_pickups_check_refs();
--   drop function if exists pickup_places_check_area();

-- 1. pickup_areas ---------------------------------------------------------------
create table if not exists pickup_areas (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 80),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  position integer not null default 100,
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists pickup_areas_slug_uniq on pickup_areas(website_id, slug);
drop trigger if exists pickup_areas_set_updated_at on pickup_areas;
create trigger pickup_areas_set_updated_at before update on pickup_areas
  for each row execute function set_updated_at();

-- 2. pickup_places --------------------------------------------------------------
create table if not exists pickup_places (
  id uuid primary key default gen_random_uuid(),
  area_id uuid not null references pickup_areas(id) on delete restrict,
  kind text not null check (kind in ('AIRPORT', 'HOTEL', 'STATION', 'BORDER', 'FIXED', 'ROUTE', 'CUSTOM')),
  name text not null check (length(btrim(name)) between 2 and 160),
  address text check (address is null or length(address) <= 300),
  map_url text check (map_url is null or (map_url ~ '^https://' and length(map_url) <= 500)),
  -- The place the form suggests first for this area (vd Viện Y học biển ở Hải Phòng).
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists pickup_places_name_uniq on pickup_places(area_id, lower(btrim(name)));
create unique index if not exists pickup_places_default_uniq on pickup_places(area_id) where is_default;
drop trigger if exists pickup_places_set_updated_at on pickup_places;
create trigger pickup_places_set_updated_at before update on pickup_places
  for each row execute function set_updated_at();

-- 3. group_tour_pickups ---------------------------------------------------------
create table if not exists group_tour_pickups (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references group_tours(id) on delete cascade,
  position integer not null default 0,
  -- "Xe từ Hải Phòng": set only when the tour runs separate buses with their own
  -- price and pickup points (vd Bái Đính). Null = one bus, all points on one route.
  route_label text check (route_label is null or length(btrim(route_label)) between 2 and 80),
  area_id uuid not null references pickup_areas(id) on delete restrict,
  -- Null = chỗ đón chưa rõ.
  place_id uuid references pickup_places(id) on delete restrict,
  kind text not null check (kind in ('AIRPORT', 'HOTEL', 'STATION', 'BORDER', 'FIXED', 'ROUTE', 'CUSTOM')),
  -- EXACT đúng giờ, APPROX giờ dự kiến (du di), TICKET theo giờ bay / tàu của khách, CONTACT chưa rõ.
  time_mode text not null default 'CONTACT' check (time_mode in ('EXACT', 'APPROX', 'TICKET', 'CONTACT')),
  pickup_time time,
  pickup_time_to time,
  -- -1 = đêm trước ngày 1.
  day_offset smallint not null default 0 check (day_offset between -1 and 0),
  -- Against the tour price. CONTACT = chưa rõ có chênh giá không.
  adjust_type text not null default 'CONTACT' check (adjust_type in ('NONE', 'SURCHARGE', 'DISCOUNT', 'CONTACT')),
  adjust_unit text not null default 'PER_GUEST' check (adjust_unit in ('PER_GUEST', 'PER_GROUP')),
  -- Always positive; adjust_type says the direction. Child null = same as adult, infant null = 0.
  amount_adult bigint check (amount_adult is null or amount_adult between 1 and 100000000),
  amount_child bigint check (amount_child is null or amount_child between 0 and 100000000),
  amount_infant bigint check (amount_infant is null or amount_infant between 0 and 100000000),
  -- Null = trả về đúng điểm đã đón.
  dropoff_note text check (dropoff_note is null or length(dropoff_note) <= 300),
  -- Shown on the website.
  note text check (note is null or length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint group_tour_pickups_time_shape check (
    case when time_mode in ('EXACT', 'APPROX') then pickup_time is not null
         else pickup_time is null and pickup_time_to is null end
  ),
  constraint group_tour_pickups_amount_shape check (
    case when adjust_type in ('SURCHARGE', 'DISCOUNT') then amount_adult is not null
         else amount_adult is null and amount_child is null and amount_infant is null end
  ),
  constraint group_tour_pickups_group_amount check (
    adjust_unit = 'PER_GUEST' or (amount_child is null and amount_infant is null)
  )
);
create index if not exists group_tour_pickups_tour_idx on group_tour_pickups(tour_id, position);
create index if not exists group_tour_pickups_area_idx on group_tour_pickups(area_id);
create index if not exists group_tour_pickups_place_idx on group_tour_pickups(place_id) where place_id is not null;
drop trigger if exists group_tour_pickups_set_updated_at on group_tour_pickups;
create trigger group_tour_pickups_set_updated_at before update on group_tour_pickups
  for each row execute function set_updated_at();

-- The area belongs to the tour's website and the place to the area.
create or replace function group_tour_pickups_check_refs()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (
    select 1 from pickup_areas a join group_tours t on t.website_id = a.website_id
    where a.id = new.area_id and t.id = new.tour_id
  ) then
    raise exception 'pickup area % is not on the website of tour %', new.area_id, new.tour_id using errcode = '23514';
  end if;
  if new.place_id is not null and not exists (
    select 1 from pickup_places p where p.id = new.place_id and p.area_id = new.area_id
  ) then
    raise exception 'pickup place % is not in area %', new.place_id, new.area_id using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists group_tour_pickups_check_refs on group_tour_pickups;
create trigger group_tour_pickups_check_refs before insert or update on group_tour_pickups
  for each row execute function group_tour_pickups_check_refs();

-- A place already used by a tour keeps its area (the check above would break).
create or replace function pickup_places_check_area()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.area_id is distinct from old.area_id
     and exists (select 1 from group_tour_pickups g where g.place_id = old.id) then
    raise exception 'pickup place % is used by tours, its area cannot change', old.id using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function pickup_places_check_area() from public;
drop trigger if exists pickup_places_check_area on pickup_places;
create trigger pickup_places_check_area before update on pickup_places
  for each row execute function pickup_places_check_area();

-- 4. group_tour_pickup_costs ----------------------------------------------------
-- Chênh lệch giá vốn so với giá vốn chung của tour: âm = nhà cung cấp giảm,
-- dương = nhà cung cấp thu thêm.
create table if not exists group_tour_pickup_costs (
  pickup_id uuid primary key references group_tour_pickups(id) on delete cascade,
  delta_adult bigint check (delta_adult is null or delta_adult between -100000000 and 100000000),
  delta_child bigint check (delta_child is null or delta_child between -100000000 and 100000000),
  note text check (note is null or length(note) <= 500),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists group_tour_pickup_costs_set_updated_at on group_tour_pickup_costs;
create trigger group_tour_pickup_costs_set_updated_at before update on group_tour_pickup_costs
  for each row execute function set_updated_at();
