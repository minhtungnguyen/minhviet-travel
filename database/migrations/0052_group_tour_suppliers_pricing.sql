-- 0052_group_tour_suppliers_pricing.sql
-- Purpose (tour ghép quốc tế, bước B, owner rules 14/12/2026):
--   1. suppliers: danh sách nhà cung cấp NỘI BỘ (tên đầy đủ, ký hiệu, SĐT,
--      email, website, giám đốc, đầu mối liên hệ). Never public: no anon grant,
--      not the same thing as `partners` (public logos).
--   2. group_tours.supplier_id + internal_code: mã tour nội bộ
--      <KÝ HIỆU NCC>_<MÃ NƯỚC>_<SỐ>, vd DSV_TQ_001. Staff only: the anon column
--      grant (policies/0017, 0034) does NOT include these two columns. The
--      public keeps seeing `code` (MV code) or nothing.
--   3. Giá trẻ em / em bé theo % giá người lớn + mốc tuổi (tuổi tính tại ngày
--      khởi hành), per tour. Public.
--   4. Ưu đãi nhóm, hai kiểu (owner 14/12): giảm cho TỪNG KHÁCH hoặc cho CẢ
--      ĐOÀN, từ N khách trở lên. Public (shown on the website).
--   5. So sánh tour cùng hành trình (owner card 14/12/2026: gom dữ liệu vào
--      bước B, màn hình so sánh làm bước D): compare_group = khóa nhóm "cùng
--      hành trình" (vd da-nang-hoi-an-4n3d); spec = "thẻ thông số" có cấu trúc
--      (khách sạn, bữa ăn, điểm mua sắm, bay thẳng...). Điểm tham quan từng
--      ngày nằm trong itinerary (jsonb sẵn có). Public.
--   6. group_tour_costs: giá vốn per tour / per departure date. Only
--      group_tour.cost.read / group_tour.cost.update (SUPER_ADMIN, CEO,
--      CHIEF_ACCOUNTANT, ACCOUNTANT; owner card 14/12/2026). Separate table
--      because anon has column grants on group_tours and authenticated has
--      table grants: a column there would be one GRANT mistake from public.
--
-- Additive only: existing rows keep working (all new columns nullable or
-- defaulted). RLS in policies/0034, permissions in seeds/0052.
--
-- Rollback (policies/0034 rollback first, then):
--   drop table if exists group_tour_costs;
--   drop function if exists group_tour_costs_check_departure();
--   drop index if exists group_tours_internal_code_uniq;
--   drop index if exists group_tours_compare_group_idx;
--   alter table group_tours
--     drop constraint if exists group_tours_internal_code_format,
--     drop constraint if exists group_tours_child_percent_range,
--     drop constraint if exists group_tours_infant_percent_range,
--     drop constraint if exists group_tours_age_bands,
--     drop constraint if exists group_tours_group_discounts_array,
--     drop constraint if exists group_tours_compare_group_format,
--     drop constraint if exists group_tours_spec_object,
--     drop column if exists compare_group,
--     drop column if exists spec,
--     drop column if exists supplier_id,
--     drop column if exists internal_code,
--     drop column if exists child_percent,
--     drop column if exists infant_percent,
--     drop column if exists infant_age_under,
--     drop column if exists child_age_under,
--     drop column if exists group_discounts;
--   drop table if exists suppliers;

-- 1. suppliers ----------------------------------------------------------------
create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  -- Ký hiệu chuẩn hóa: DSV, VTR... 2–10 chữ in hoa/số. Never reused, even
  -- after the supplier is hidden (owner 14/12: trùng ký hiệu thì từ chối).
  code text not null check (code ~ '^[A-Z0-9]{2,10}$'),
  full_name text not null check (length(btrim(full_name)) between 2 and 200),
  short_name text check (short_name is null or length(short_name) <= 80),
  phone text check (phone is null or length(phone) <= 40),
  email text check (email is null or length(email) <= 200),
  website text check (website is null or length(website) <= 300),
  director_name text check (director_name is null or length(director_name) <= 120),
  contact_name text check (contact_name is null or length(contact_name) <= 120),
  contact_phone text check (contact_phone is null or length(contact_phone) <= 40),
  contact_email text check (contact_email is null or length(contact_email) <= 200),
  note text check (note is null or length(note) <= 4000),
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'INACTIVE')),
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- No deleted_at: a supplier is set INACTIVE, so old tour codes keep their meaning.
create unique index if not exists suppliers_code_uniq on suppliers(website_id, code);
create index if not exists suppliers_status_idx on suppliers(website_id, status, code);
drop trigger if exists suppliers_set_updated_at on suppliers;
create trigger suppliers_set_updated_at before update on suppliers
  for each row execute function set_updated_at();

-- 2–4. group_tours columns ----------------------------------------------------
alter table group_tours
  add column if not exists supplier_id uuid references suppliers(id) on delete restrict,
  add column if not exists internal_code text,
  add column if not exists child_percent smallint,
  add column if not exists infant_percent smallint,
  -- Em bé: dưới N tuổi (mặc định 2). Trẻ em: từ N đến dưới M tuổi (mặc định 12).
  add column if not exists infant_age_under smallint not null default 2,
  add column if not exists child_age_under smallint not null default 12,
  -- [{ "mode": "PER_GUEST" | "PER_GROUP", "minGuests": 2, "amount": 500000, "note": "..." }]
  -- PER_GUEST: mỗi khách được giảm amount. PER_GROUP: cả đoàn/booking giảm amount.
  -- Shape checked by the app (zod); the DB only keeps it an array.
  add column if not exists group_discounts jsonb not null default '[]'::jsonb,
  -- Nhóm "cùng hành trình" để so sánh (bước D). Same key = same route.
  add column if not exists compare_group text,
  -- Thẻ thông số (shape checked by the app, zod `tourSpecSchema`).
  add column if not exists spec jsonb not null default '{}'::jsonb;

alter table group_tours
  drop constraint if exists group_tours_internal_code_format,
  add constraint group_tours_internal_code_format
    check (internal_code is null or internal_code ~ '^[A-Z0-9]{2,10}_[A-Z]{2,3}_[0-9]{3,4}$'),
  drop constraint if exists group_tours_child_percent_range,
  add constraint group_tours_child_percent_range
    check (child_percent is null or child_percent between 1 and 100),
  drop constraint if exists group_tours_infant_percent_range,
  add constraint group_tours_infant_percent_range
    check (infant_percent is null or infant_percent between 0 and 100),
  drop constraint if exists group_tours_age_bands,
  add constraint group_tours_age_bands
    check (infant_age_under between 1 and 6 and child_age_under between infant_age_under + 1 and 18),
  drop constraint if exists group_tours_group_discounts_array,
  add constraint group_tours_group_discounts_array
    check (jsonb_typeof(group_discounts) = 'array' and jsonb_array_length(group_discounts) <= 10),
  drop constraint if exists group_tours_compare_group_format,
  add constraint group_tours_compare_group_format
    check (compare_group is null or compare_group ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(compare_group) <= 80),
  drop constraint if exists group_tours_spec_object,
  add constraint group_tours_spec_object
    check (jsonb_typeof(spec) = 'object');

create unique index if not exists group_tours_internal_code_uniq
  on group_tours(website_id, internal_code) where deleted_at is null and internal_code is not null;
create index if not exists group_tours_compare_group_idx
  on group_tours(website_id, compare_group) where deleted_at is null and compare_group is not null;
create index if not exists group_tours_supplier_idx
  on group_tours(supplier_id) where supplier_id is not null;

-- 5. group_tour_costs ---------------------------------------------------------
-- departure_id null = giá vốn chung của tour (dùng cho lịch lặp hằng ngày/tuần
-- và cho ngày đi chưa có dòng riêng).
create table if not exists group_tour_costs (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references group_tours(id) on delete cascade,
  departure_id uuid references group_tour_departures(id) on delete cascade,
  cost_adult bigint check (cost_adult is null or cost_adult >= 0),
  cost_child bigint check (cost_child is null or cost_child >= 0),
  cost_infant bigint check (cost_infant is null or cost_infant >= 0),
  cost_single_supplement bigint check (cost_single_supplement is null or cost_single_supplement >= 0),
  -- Hoa hồng / chiết khấu NCC như ghi trong file riêng, vd "HH 1.000.000/khách".
  commission_note text check (commission_note is null or length(commission_note) <= 1000),
  note text check (note is null or length(note) <= 2000),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists group_tour_costs_tour_default_uniq
  on group_tour_costs(tour_id) where departure_id is null;
create unique index if not exists group_tour_costs_departure_uniq
  on group_tour_costs(departure_id) where departure_id is not null;
drop trigger if exists group_tour_costs_set_updated_at on group_tour_costs;
create trigger group_tour_costs_set_updated_at before update on group_tour_costs
  for each row execute function set_updated_at();

-- A cost row for a departure must belong to the same tour.
create or replace function group_tour_costs_check_departure()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.departure_id is not null and not exists (
    select 1 from group_tour_departures d where d.id = new.departure_id and d.tour_id = new.tour_id
  ) then
    raise exception 'departure % does not belong to tour %', new.departure_id, new.tour_id using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists group_tour_costs_check_departure on group_tour_costs;
create trigger group_tour_costs_check_departure before insert or update on group_tour_costs
  for each row execute function group_tour_costs_check_departure();
