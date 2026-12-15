-- 0054_supplier_documents_hotel_spec.sql
-- Purpose (Khách sạn & Resort + Nhà cung cấp, owner approved 15/12/2026,
-- design /thiet-ke-nhap-ai-khach-san mục 9b + 10):
--   1. suppliers: chuẩn hóa tên NCC dùng chung cho mọi mảng (tour ghép, khách
--      sạn, du thuyền, vé...): mã số thuế (không trùng khi có), loại dịch vụ
--      (chọn nhiều), quan hệ (ký trực tiếp / đại lý cấp 1), thương hiệu /
--      tập đoàn, "yêu cầu quảng bá" (vd khách sạn phải duyệt chữ và ảnh).
--   2. supplier_documents: hồ sơ làm việc của mỗi NCC. Mỗi dòng một tài liệu:
--        TA_RATE, SALES_POLICY, CONTRACT  = ngăn KHÓA (giá TA, chính sách bán,
--                                           hợp đồng): chỉ supplier.rates.read
--        PHOTO_LINK, PROMOTION, BROCHURE, OTHER = hồ sơ chung (link Google
--                                           Drive ảnh, khuyến mại, giới thiệu)
--      Không xóa, chỉ lưu trữ (status ARCHIVED). Never public.
--   3. Kho file riêng `supplier-private` (riêng tư, 25 MB/file). Không có
--      chính sách storage cho người đăng nhập: chỉ máy chủ (service role) đọc
--      / ghi sau khi kiểm quyền, và cấp link tạm 5 phút. Khác `media-private`
--      (mọi vai trò có quyền Thư viện ảnh đọc được, kể cả CTV nội dung).
--   4. showroom_items (Khách sạn & Resort): loại hình, hạng sao + nguồn sao,
--      thẻ thông số `spec` (JSON đối tượng, kiểm bằng Zod), NCC chính và mã
--      nội bộ KS_<KÝ HIỆU NCC>_001 (du thuyền DT_...). Khách vãng lai đọc
--      được loại hình / sao / spec, KHÔNG đọc được supplier_id, internal_code
--      (policies/0036).
--
-- Additive only: existing rows keep working (new columns nullable or
-- defaulted). RLS + guards in policies/0036, permissions in seeds/0054.
-- AI Import for hotels (ai_import_jobs.product_type, ai_import_items target)
-- is NOT here: it ships with the hotel adapter (PR 3) in its own small SQL.
--
-- Rollback (policies/0036 rollback first, then):
--   alter table showroom_items
--     drop constraint if exists showroom_items_property_type_check,
--     drop constraint if exists showroom_items_star_rating_check,
--     drop constraint if exists showroom_items_star_basis_check,
--     drop constraint if exists showroom_items_spec_object,
--     drop constraint if exists showroom_items_internal_code_format,
--     drop column if exists property_type,
--     drop column if exists star_rating,
--     drop column if exists star_basis,
--     drop column if exists spec,
--     drop column if exists supplier_id,
--     drop column if exists internal_code;
--   drop index if exists showroom_items_internal_code_uniq;
--   drop index if exists showroom_items_supplier_idx;
--   drop table if exists supplier_documents;
--   delete from storage.buckets where id = 'supplier-private'
--     and not exists (select 1 from storage.objects where bucket_id = 'supplier-private');
--   drop index if exists suppliers_tax_code_uniq;
--   alter table suppliers
--     drop constraint if exists suppliers_service_types_check,
--     drop column if exists tax_code,
--     drop column if exists service_types,
--     drop column if exists relation,
--     drop column if exists brand_group,
--     drop column if exists promo_requirements;

-- 1. suppliers: chuẩn hóa -------------------------------------------------------
alter table suppliers
  add column if not exists tax_code text check (tax_code is null or tax_code ~ '^[0-9]{10}(-[0-9]{3})?$'),
  add column if not exists service_types text[] not null default '{}',
  add column if not exists relation text check (relation is null or relation in ('DIRECT', 'AGENT')),
  add column if not exists brand_group text check (brand_group is null or length(brand_group) <= 120),
  add column if not exists promo_requirements text check (promo_requirements is null or length(promo_requirements) <= 2000);

alter table suppliers drop constraint if exists suppliers_service_types_check;
alter table suppliers add constraint suppliers_service_types_check check (
  service_types <@ array['GROUP_TOUR', 'HOTEL', 'CRUISE', 'TICKET', 'TRANSPORT', 'VISA', 'OTHER']::text[]
  and cardinality(service_types) <= 7
);

-- Mã số thuế: một pháp nhân một NCC (owner 15/12: chống trùng theo MST).
create unique index if not exists suppliers_tax_code_uniq on suppliers(website_id, tax_code) where tax_code is not null;

-- 2. supplier_documents ---------------------------------------------------------
create table if not exists supplier_documents (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  supplier_id uuid not null references suppliers(id) on delete restrict,
  -- Optional: the hotel / resort this document is about (a group contract may cover several).
  showroom_item_id uuid references showroom_items(id) on delete set null,
  kind text not null check (kind in ('TA_RATE', 'SALES_POLICY', 'CONTRACT', 'PHOTO_LINK', 'PROMOTION', 'BROCHURE', 'OTHER')),
  title text not null check (length(btrim(title)) between 2 and 200),
  content text check (content is null or length(content) <= 8000),
  -- [{ "label": "Ảnh phòng", "url": "https://drive.google.com/..." }], at most 10.
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 10),
  -- One file per document, in bucket supplier-private under suppliers/<supplier_id>/locked|general/.
  file_path text check (file_path is null or (length(file_path) <= 500 and file_path !~ '\.\.')),
  file_name text check (file_name is null or length(file_name) <= 255),
  file_size bigint check (file_size is null or (file_size > 0 and file_size <= 26214400)),
  file_mime text check (file_mime is null or length(file_mime) <= 120),
  file_sha256 text check (file_sha256 is null or file_sha256 ~ '^[0-9a-f]{64}$'),
  -- Hiệu lực (giá TA, chính sách, hợp đồng, khuyến mại).
  valid_from date,
  valid_to date,
  -- Khuyến mại: ngày ở từ–đến, chỉ áp dụng đặt mới, ở tối thiểu.
  stay_from date,
  stay_to date,
  new_bookings_only boolean not null default false,
  min_nights smallint check (min_nights is null or min_nights between 1 and 60),
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'ARCHIVED')),
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_to is null or valid_from is null or valid_to >= valid_from),
  check (stay_to is null or stay_from is null or stay_to >= stay_from),
  check ((file_path is null) = (file_name is null)),
  -- Each document says something: text, a link or a file.
  check (content is not null or jsonb_array_length(links) > 0 or file_path is not null)
);
-- No deleted_at: documents are archived so the history of rates stays.
create index if not exists supplier_documents_supplier_idx on supplier_documents(supplier_id, kind, status, valid_to);
create index if not exists supplier_documents_item_idx on supplier_documents(showroom_item_id) where showroom_item_id is not null;
-- One row per stored file (paths carry a random uuid).
create unique index if not exists supplier_documents_file_path_uniq on supplier_documents(file_path) where file_path is not null;
create index if not exists supplier_documents_expiry_idx on supplier_documents(website_id, valid_to) where status = 'ACTIVE' and valid_to is not null;
drop trigger if exists supplier_documents_set_updated_at on supplier_documents;
create trigger supplier_documents_set_updated_at before update on supplier_documents
  for each row execute function set_updated_at();

-- 3. Kho file khóa ----------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('supplier-private', 'supplier-private', false, 26214400)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit;

-- 4. showroom_items: thẻ thông số khách sạn ------------------------------------
alter table showroom_items
  add column if not exists property_type text,
  add column if not exists star_rating smallint,
  add column if not exists star_basis text,
  add column if not exists spec jsonb not null default '{}',
  add column if not exists supplier_id uuid references suppliers(id) on delete restrict,
  add column if not exists internal_code text;

alter table showroom_items drop constraint if exists showroom_items_property_type_check;
alter table showroom_items add constraint showroom_items_property_type_check check (
  property_type is null
  or (kind = 'HOTEL' and property_type in ('HOTEL', 'RESORT', 'BUNGALOW', 'HOMESTAY', 'VILLA', 'APARTMENT'))
);
alter table showroom_items drop constraint if exists showroom_items_star_rating_check;
alter table showroom_items add constraint showroom_items_star_rating_check check (star_rating is null or star_rating between 1 and 5);
-- OFFICIAL = quyết định công nhận hạng sao; SUPPLIER = theo tài liệu khách sạn
-- (owner 15/12: file TA ghi sao thì hiện); UNVERIFIED = không hiện sao.
alter table showroom_items drop constraint if exists showroom_items_star_basis_check;
alter table showroom_items add constraint showroom_items_star_basis_check check (
  star_basis is null or star_basis in ('OFFICIAL', 'SUPPLIER', 'UNVERIFIED')
);
alter table showroom_items drop constraint if exists showroom_items_spec_object;
alter table showroom_items add constraint showroom_items_spec_object check (
  jsonb_typeof(spec) = 'object' and octet_length(spec::text) <= 64000
);
-- KS_VPHL_001 (khách sạn), DT_ABC_001 (du thuyền). Middle part = ký hiệu NCC (guard in policies/0036).
alter table showroom_items drop constraint if exists showroom_items_internal_code_format;
alter table showroom_items add constraint showroom_items_internal_code_format check (
  internal_code is null or internal_code ~ '^(KS|DT)_[A-Z0-9]{2,10}_[0-9]{3,4}$'
);
create unique index if not exists showroom_items_internal_code_uniq on showroom_items(website_id, internal_code)
  where internal_code is not null;
create index if not exists showroom_items_supplier_idx on showroom_items(supplier_id) where supplier_id is not null;
