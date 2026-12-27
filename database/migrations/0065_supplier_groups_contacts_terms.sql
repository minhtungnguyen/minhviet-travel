-- 0065_supplier_groups_contacts_terms.sql
-- Purpose (Nhà cung cấp bước 2, owner 27/12/2026 "làm bước 2"):
--   1. supplier_categories: nhóm nhà cung cấp hai tầng (dịch vụ du lịch / vận
--      hành công ty), sửa được trong Admin. Thay danh sách 7 nhóm khóa cứng.
--      suppliers.service_types vẫn là nơi lưu "NCC này thuộc nhóm nào", nay
--      chứa khóa của supplier_categories.
--   2. supplier_contacts: nhiều đầu mối theo vai trò và mảng phụ trách. Đầu
--      mối chính luôn được chép ngược về suppliers.contact_* để các màn hình
--      và Nhập bằng AI đang dùng cột cũ chạy bình thường.
--   3. supplier_service_terms: điều kiện cọc / hoàn hủy / xác nhận theo TỪNG
--      mảng. Có ô số (phần trăm cọc, số ngày, số giờ) để Đơn hàng sau này tự
--      tính hạn. Thứ tự ưu tiên khi áp dụng: ngày đi > tour > dòng này.
--   4. suppliers: địa chỉ, tỉnh thành, nơi phục vụ (mã nước ISO của bảng
--      countries, mã tỉnh của bảng provinces). Không có danh sách riêng.
--   5. provinces.aliases: tên cũ và điểm du lịch quen gọi, để tìm (gõ "Nha
--      Trang" ra Khánh Hòa).
--   6. supplier_documents: thêm loại LICENSE (giấy phép) có ngày hết hạn.
--
-- Additive only. RLS + guards in policies/0047, data in seeds/0072.
--
-- Rollback (policies/0047 rollback first, then):
--   delete from supplier_documents where kind = 'LICENSE';  -- chỉ khi đã sao lưu
--   alter table supplier_documents drop constraint if exists supplier_documents_kind_check;
--   alter table supplier_documents add constraint supplier_documents_kind_check
--     check (kind in ('TA_RATE', 'SALES_POLICY', 'CONTRACT', 'PHOTO_LINK', 'PROMOTION', 'BROCHURE', 'OTHER'));
--   drop trigger if exists suppliers_sync_primary_contact on suppliers;
--   drop trigger if exists supplier_contacts_sync_supplier on supplier_contacts;
--   drop trigger if exists supplier_contacts_primary on supplier_contacts;
--   drop trigger if exists suppliers_check_lists on suppliers;
--   drop table if exists supplier_service_terms;
--   drop table if exists supplier_contacts;
--   drop function if exists suppliers_sync_primary_contact();
--   drop function if exists supplier_contacts_sync_supplier();
--   drop function if exists supplier_contacts_primary();
--   drop function if exists suppliers_check_lists();
--   drop function if exists supplier_category_keys_ok(uuid, text[]);
--   drop table if exists supplier_categories;
--   update suppliers set service_types = array(select t from unnest(service_types) t
--     where t in ('GROUP_TOUR', 'HOTEL', 'CRUISE', 'TICKET', 'TRANSPORT', 'VISA', 'OTHER'));
--   alter table suppliers drop constraint if exists suppliers_service_types_check;
--   alter table suppliers add constraint suppliers_service_types_check check (
--     service_types <@ array['GROUP_TOUR', 'HOTEL', 'CRUISE', 'TICKET', 'TRANSPORT', 'VISA', 'OTHER']::text[]
--     and cardinality(service_types) <= 7);
--   alter table suppliers drop column if exists address, drop column if exists province_code,
--     drop column if exists service_countries, drop column if exists service_provinces;
--   alter table provinces drop column if exists aliases;

-- 1. Nhóm nhà cung cấp ----------------------------------------------------------
create table if not exists supplier_categories (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  -- Khóa cố định, máy dùng (GROUP_TOUR, HOTEL...). Đổi tên hiển thị thì sửa `name`.
  key text not null check (key ~ '^[A-Z][A-Z0-9_]{1,39}$'),
  name text not null check (length(btrim(name)) between 2 and 60),
  tier text not null check (tier in ('TRAVEL', 'COMPANY')),
  sort_order integer not null default 100,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'HIDDEN')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (website_id, key)
);
-- No delete: a group is hidden, so suppliers and terms that use it keep their meaning.
create unique index if not exists supplier_categories_name_uniq on supplier_categories(website_id, lower(btrim(name)));
drop trigger if exists supplier_categories_set_updated_at on supplier_categories;
create trigger supplier_categories_set_updated_at before update on supplier_categories
  for each row execute function set_updated_at();

-- The 7 old groups count as known until the website has its own list (seeds/0072).
create or replace function supplier_category_keys_ok(site uuid, keys text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case when exists (select 1 from supplier_categories c where c.website_id = site)
    then not exists (
      select 1 from unnest(keys) k
      where not exists (select 1 from supplier_categories c where c.website_id = site and c.key = k))
    else keys <@ array['GROUP_TOUR', 'HOTEL', 'CRUISE', 'TICKET', 'TRANSPORT', 'VISA', 'OTHER']::text[]
  end
$$;

-- 4 + 5. Địa chỉ và nơi phục vụ ---------------------------------------------------
alter table provinces add column if not exists aliases text[] not null default '{}';
alter table suppliers
  add column if not exists address text check (address is null or length(address) <= 300),
  add column if not exists province_code text check (province_code is null or length(province_code) <= 10),
  -- ISO 3166-1 alpha-2 (countries.code). 'VN' = cả nước.
  add column if not exists service_countries text[] not null default '{}' check (cardinality(service_countries) <= 60),
  -- provinces.code của Việt Nam.
  add column if not exists service_provinces text[] not null default '{}' check (cardinality(service_provinces) <= 40);

alter table suppliers drop constraint if exists suppliers_service_types_check;
alter table suppliers add constraint suppliers_service_types_check check (cardinality(service_types) <= 20);

-- Array values cannot have a foreign key: check them when they change.
create or replace function suppliers_check_lists()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.service_types is distinct from old.service_types then
    if not supplier_category_keys_ok(new.website_id, new.service_types) then
      raise exception 'Nhóm nhà cung cấp không có trong danh mục' using errcode = '23514';
    end if;
  end if;
  if tg_op = 'INSERT' or new.service_countries is distinct from old.service_countries then
    if exists (select 1 from unnest(new.service_countries) v where not exists (select 1 from countries c where c.code = v)) then
      raise exception 'Nước phục vụ không có trong Danh mục nước' using errcode = '23514';
    end if;
  end if;
  if tg_op = 'INSERT' or new.service_provinces is distinct from old.service_provinces
     or new.province_code is distinct from old.province_code then
    if exists (select 1 from unnest(new.service_provinces || new.province_code) v
               where v is not null and not exists (select 1 from provinces p where p.country_code = 'VN' and p.code = v)) then
      raise exception 'Tỉnh thành không có trong danh mục' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists suppliers_check_lists on suppliers;
create trigger suppliers_check_lists before insert or update on suppliers
  for each row execute function suppliers_check_lists();

-- 2. Đầu mối ----------------------------------------------------------------------
create table if not exists supplier_contacts (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  supplier_id uuid not null references suppliers(id) on delete restrict,
  name text check (name is null or length(name) <= 120),
  -- Kinh doanh, Đặt chỗ, Điều hành, Kế toán, Trực khẩn cấp...
  role_title text check (role_title is null or length(role_title) <= 80),
  -- Mảng phụ trách (supplier_categories.key). Rỗng = mọi mảng.
  service_types text[] not null default '{}' check (cardinality(service_types) <= 20),
  phone text check (phone is null or length(phone) <= 40),
  -- Trống = dùng số điện thoại.
  zalo text check (zalo is null or length(zalo) <= 200),
  email text check (email is null or length(email) <= 200),
  note text check (note is null or length(note) <= 500),
  is_primary boolean not null default false,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'ARCHIVED')),
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coalesce(name, phone, zalo, email) is not null),
  check (not (is_primary and status = 'ARCHIVED'))
);
create index if not exists supplier_contacts_supplier_idx on supplier_contacts(supplier_id, status);
create unique index if not exists supplier_contacts_primary_uniq on supplier_contacts(supplier_id) where is_primary;
drop trigger if exists supplier_contacts_set_updated_at on supplier_contacts;
create trigger supplier_contacts_set_updated_at before update on supplier_contacts
  for each row execute function set_updated_at();

-- Exactly one main contact while a supplier has any: a new main one replaces the
-- old one, the first contact becomes the main one, an archived one steps down.
create or replace function supplier_contacts_primary()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'ARCHIVED' then
    new.is_primary := false;
  elsif new.is_primary then
    update supplier_contacts set is_primary = false
    where supplier_id = new.supplier_id and id <> new.id and is_primary;
  elsif pg_trigger_depth() = 1 and not exists (
      select 1 from supplier_contacts c where c.supplier_id = new.supplier_id and c.id <> new.id and c.is_primary) then
    new.is_primary := true;
  end if;
  return new;
end;
$$;
drop trigger if exists supplier_contacts_primary on supplier_contacts;
create trigger supplier_contacts_primary before insert or update on supplier_contacts
  for each row execute function supplier_contacts_primary();

-- Main contact → suppliers.contact_* (old columns, read by lists and AI import).
create or replace function supplier_contacts_sync_supplier()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare main supplier_contacts%rowtype;
begin
  -- Started by the supplier row itself (below), or by the step-down of the old main contact.
  if pg_trigger_depth() > 1 then return null; end if;
  select * into main from supplier_contacts where supplier_id = new.supplier_id and is_primary;
  if not found then
    -- The main contact was archived: the oldest one left takes over.
    update supplier_contacts set is_primary = true
    where id = (select id from supplier_contacts where supplier_id = new.supplier_id and status = 'ACTIVE' order by created_at, id limit 1)
    returning * into main;
  end if;
  update suppliers s
  set contact_name = main.name, contact_phone = main.phone, contact_email = main.email
  where s.id = new.supplier_id
    and (s.contact_name, s.contact_phone, s.contact_email) is distinct from (main.name, main.phone, main.email);
  return null;
end;
$$;
drop trigger if exists supplier_contacts_sync_supplier on supplier_contacts;
create trigger supplier_contacts_sync_supplier after insert or update on supplier_contacts
  for each row execute function supplier_contacts_sync_supplier();

-- suppliers.contact_* written directly (new supplier form, AI import) → main contact.
create or replace function suppliers_sync_primary_contact()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 or coalesce(new.contact_name, new.contact_phone, new.contact_email) is null then return null; end if;
  if tg_op = 'UPDATE' and (new.contact_name, new.contact_phone, new.contact_email)
       is not distinct from (old.contact_name, old.contact_phone, old.contact_email) then
    return null;
  end if;
  update supplier_contacts set name = new.contact_name, phone = new.contact_phone, email = new.contact_email
  where supplier_id = new.id and is_primary;
  if not found then
    insert into supplier_contacts (website_id, supplier_id, name, phone, email, is_primary, created_by, updated_by)
    values (new.website_id, new.id, new.contact_name, new.contact_phone, new.contact_email, true, new.updated_by, new.updated_by);
  end if;
  return null;
end;
$$;
drop trigger if exists suppliers_sync_primary_contact on suppliers;
create trigger suppliers_sync_primary_contact after insert or update on suppliers
  for each row execute function suppliers_sync_primary_contact();

-- Đầu mối đang có → đầu mối chính. Chạy lại không tạo trùng.
insert into supplier_contacts (website_id, supplier_id, name, phone, email, is_primary)
select s.website_id, s.id, nullif(btrim(s.contact_name), ''), nullif(btrim(s.contact_phone), ''), nullif(btrim(s.contact_email), ''), true
from suppliers s
where coalesce(nullif(btrim(s.contact_name), ''), nullif(btrim(s.contact_phone), ''), nullif(btrim(s.contact_email), '')) is not null
  and not exists (select 1 from supplier_contacts c where c.supplier_id = s.id);

-- 3. Điều kiện theo mảng ------------------------------------------------------------
create table if not exists supplier_service_terms (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  supplier_id uuid not null references suppliers(id) on delete restrict,
  category_key text not null,
  deposit_percent smallint check (deposit_percent is null or deposit_percent between 0 and 100),
  -- Trả đủ trước ngày đi N ngày.
  balance_days_before smallint check (balance_days_before is null or balance_days_before between 0 and 365),
  deposit_note text check (deposit_note is null or length(deposit_note) <= 1000),
  cancellation text check (cancellation is null or length(cancellation) <= 3000),
  -- Xác nhận chỗ trong N giờ.
  confirm_hours smallint check (confirm_hours is null or confirm_hours between 0 and 720),
  booking_channel text check (booking_channel is null or length(booking_channel) <= 300),
  note text check (note is null or length(note) <= 2000),
  -- Ngày gần nhất nhân viên hỏi lại nhà cung cấp.
  checked_on date,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supplier_id, category_key),
  foreign key (website_id, category_key) references supplier_categories(website_id, key) on update restrict on delete restrict
);
drop trigger if exists supplier_service_terms_set_updated_at on supplier_service_terms;
create trigger supplier_service_terms_set_updated_at before update on supplier_service_terms
  for each row execute function set_updated_at();

-- 6. Giấy phép ------------------------------------------------------------------------
alter table supplier_documents drop constraint if exists supplier_documents_kind_check;
alter table supplier_documents add constraint supplier_documents_kind_check
  check (kind in ('TA_RATE', 'SALES_POLICY', 'CONTRACT', 'LICENSE', 'PHOTO_LINK', 'PROMOTION', 'BROCHURE', 'OTHER'));
