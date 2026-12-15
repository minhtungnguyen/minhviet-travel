-- 0036_supplier_documents_hotel_spec_policies.sql
-- Purpose: RLS + guards for database/migrations/0054_supplier_documents_hotel_spec.sql.
-- Permissions (seeded in database/seeds/0054_supplier_documents_hotel_spec.sql):
--   supplier.docs.read    hồ sơ chung của NCC: link Drive ảnh, khuyến mại, tài liệu giới thiệu
--   supplier.rates.read   ngăn KHÓA: bảng giá TA, chính sách bán hàng, hợp đồng
--                         (owner 15/12: lãnh đạo, Sản phẩm, trưởng phòng Kinh doanh,
--                         Booking, Kế toán; nhân viên SALES chưa; ADMIN không có)
--   supplier.docs.manage  thêm / sửa / lưu trữ tài liệu (ngăn khóa cần thêm rates.read)
--
-- Kho `supplier-private`: KHÔNG có chính sách storage.objects nào ở đây, cố ý.
-- Người đăng nhập (kể cả ADMIN) không đọc / ghi thẳng được; máy chủ dùng
-- service role sau khi kiểm quyền và cấp link tạm 5 phút, ghi nhật ký mở file.
--
-- Rollback:
--   drop trigger if exists suppliers_guard_code_showroom on suppliers;
--   drop function if exists suppliers_guard_code_showroom();
--   drop trigger if exists showroom_items_guard_supplier on showroom_items;
--   drop function if exists showroom_items_guard_supplier();
--   drop trigger if exists supplier_documents_guard on supplier_documents;
--   drop function if exists supplier_documents_guard();
--   drop policy if exists "supplier_documents_read" on supplier_documents;
--   drop policy if exists "supplier_documents_insert" on supplier_documents;
--   drop policy if exists "supplier_documents_update" on supplier_documents;
--   drop function if exists supplier_doc_is_locked(text);
--   revoke select (property_type, star_rating, star_basis, spec) on showroom_items from anon;
--   drop policy if exists "suppliers_read" on suppliers;
--   create policy "suppliers_read" on suppliers for select to authenticated
--     using ((auth_has_permission('supplier.read') or auth_has_permission('supplier.manage'))
--            and website_id in (select auth_user_website_ids()));

-- suppliers: người xem hồ sơ NCC cũng thấy tên NCC -----------------------------
drop policy if exists "suppliers_read" on suppliers;
create policy "suppliers_read" on suppliers
  for select to authenticated
  using (
    (auth_has_permission('supplier.read') or auth_has_permission('supplier.manage')
     or auth_has_permission('supplier.docs.read') or auth_has_permission('supplier.rates.read')
     or auth_has_permission('supplier.docs.manage'))
    and website_id in (select auth_user_website_ids())
  );

-- The ký hiệu is also inside hotel / cruise internal codes (KS_<KÝ HIỆU>_001).
create or replace function suppliers_guard_code_showroom()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.code is distinct from old.code
     and exists (select 1 from showroom_items s where s.supplier_id = old.id and s.internal_code is not null) then
    raise exception 'Supplier code % is already used in hotel codes', old.code using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function suppliers_guard_code_showroom() from public, anon, authenticated;
drop trigger if exists suppliers_guard_code_showroom on suppliers;
create trigger suppliers_guard_code_showroom before update on suppliers
  for each row execute function suppliers_guard_code_showroom();

-- supplier_documents ------------------------------------------------------------
create or replace function supplier_doc_is_locked(doc_kind text)
returns boolean
language sql
immutable
set search_path = ''
as $$ select doc_kind in ('TA_RATE', 'SALES_POLICY', 'CONTRACT') $$;
revoke execute on function supplier_doc_is_locked(text) from public, anon;
grant execute on function supplier_doc_is_locked(text) to authenticated;

alter table supplier_documents enable row level security;
revoke all on supplier_documents from anon;
revoke delete, truncate, references, trigger on supplier_documents from authenticated;

-- Ngăn khóa: chỉ supplier.rates.read thấy dòng (kể cả tên file).
drop policy if exists "supplier_documents_read" on supplier_documents;
create policy "supplier_documents_read" on supplier_documents
  for select to authenticated
  using (
    website_id in (select auth_user_website_ids())
    and case when supplier_doc_is_locked(kind)
      then auth_has_permission('supplier.rates.read')
      else (auth_has_permission('supplier.docs.read') or auth_has_permission('supplier.rates.read')
            or auth_has_permission('supplier.docs.manage'))
    end
  );

drop policy if exists "supplier_documents_insert" on supplier_documents;
create policy "supplier_documents_insert" on supplier_documents
  for insert to authenticated
  with check (
    auth_has_permission('supplier.docs.manage')
    and (not supplier_doc_is_locked(kind) or auth_has_permission('supplier.rates.read'))
    and website_id in (select auth_user_website_ids())
  );

drop policy if exists "supplier_documents_update" on supplier_documents;
create policy "supplier_documents_update" on supplier_documents
  for update to authenticated
  using (
    auth_has_permission('supplier.docs.manage')
    and (not supplier_doc_is_locked(kind) or auth_has_permission('supplier.rates.read'))
    and website_id in (select auth_user_website_ids())
  )
  with check (
    auth_has_permission('supplier.docs.manage')
    and (not supplier_doc_is_locked(kind) or auth_has_permission('supplier.rates.read'))
    and website_id in (select auth_user_website_ids())
  );
-- No DELETE policy: documents are archived (status = 'ARCHIVED').

create or replace function supplier_documents_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    if new.supplier_id is distinct from old.supplier_id or new.website_id is distinct from old.website_id
       or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
      raise exception 'Không đổi nhà cung cấp / người tạo của tài liệu' using errcode = '23514';
    end if;
  end if;
  if not exists (select 1 from suppliers s where s.id = new.supplier_id and s.website_id = new.website_id) then
    raise exception 'Nhà cung cấp không thuộc website này' using errcode = '23514';
  end if;
  if new.showroom_item_id is not null and not exists (
       select 1 from showroom_items i where i.id = new.showroom_item_id and i.website_id = new.website_id) then
    raise exception 'Khách sạn không thuộc website này' using errcode = '23514';
  end if;
  -- Files live under suppliers/<supplier_id>/locked/ (giá TA, chính sách, hợp đồng) or
  -- suppliers/<supplier_id>/general/ in bucket supplier-private, so a general document can
  -- never point at a locked file (independent review 15/12).
  if new.file_path is not null and new.file_path not like ('suppliers/' || new.supplier_id::text
       || case when supplier_doc_is_locked(new.kind) then '/locked/%' else '/general/%' end) then
    raise exception 'Đường dẫn file không đúng thư mục của nhà cung cấp / loại tài liệu' using errcode = '23514';
  end if;
  -- A document with a file cannot cross between the locked drawer and the general one.
  if tg_op = 'UPDATE' and old.file_path is not null
     and supplier_doc_is_locked(old.kind) is distinct from supplier_doc_is_locked(new.kind) then
    raise exception 'Tài liệu có file không chuyển được giữa ngăn khóa và hồ sơ chung; tạo tài liệu mới' using errcode = '23514';
  end if;
  if auth.uid() is not null then
    new.updated_by := auth.uid();
    if tg_op = 'INSERT' then
      new.created_by := auth.uid();
      new.created_at := now();
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function supplier_documents_guard() from public, anon, authenticated;
drop trigger if exists supplier_documents_guard on supplier_documents;
create trigger supplier_documents_guard before insert or update on supplier_documents
  for each row execute function supplier_documents_guard();

-- showroom_items: thẻ thông số công khai, NCC + mã nội bộ chỉ nhân viên -----------
grant select (property_type, star_rating, star_basis, spec) on showroom_items to anon;

create or replace function showroom_items_guard_supplier()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  -- Mã nội bộ: đã lưu thì không đổi (cùng quy tắc mã tour ghép).
  if tg_op = 'UPDATE' and old.internal_code is not null and new.internal_code is distinct from old.internal_code then
    raise exception 'Mã nội bộ đã lưu thì không đổi' using errcode = '23514';
  end if;
  if (new.supplier_id is distinct from (case when tg_op = 'UPDATE' then old.supplier_id end)
      or new.internal_code is distinct from (case when tg_op = 'UPDATE' then old.internal_code end))
     and not (auth_has_permission('supplier.read') or auth_has_permission('supplier.manage')) then
    raise exception 'Missing permission: supplier.read' using errcode = '42501';
  end if;
  if new.supplier_id is not null and not exists (
       select 1 from suppliers s where s.id = new.supplier_id and s.website_id = new.website_id) then
    raise exception 'Nhà cung cấp không thuộc website của khách sạn' using errcode = '23514';
  end if;
  if new.internal_code is not null and not exists (
       select 1 from suppliers s where s.id = new.supplier_id and s.code = split_part(new.internal_code, '_', 2)) then
    raise exception 'Mã nội bộ phải chứa ký hiệu nhà cung cấp chính (KS_<KÝ HIỆU>_001)' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function showroom_items_guard_supplier() from public, anon, authenticated;
drop trigger if exists showroom_items_guard_supplier on showroom_items;
create trigger showroom_items_guard_supplier before insert or update on showroom_items
  for each row execute function showroom_items_guard_supplier();
