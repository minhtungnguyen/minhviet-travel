-- 0047_supplier_groups_contacts_terms_policies.sql
-- Purpose: RLS + guards for migrations/0065_supplier_groups_contacts_terms.sql.
--   supplier_categories, supplier_contacts: ai xem được danh sách NCC thì xem
--     được (giữ như hiện nay); sửa cần supplier.manage.
--   supplier_service_terms: xem cần supplier.terms.read (seeds/0072), sửa cần
--     thêm supplier.manage.
-- Khách vãng lai không đọc được bảng nào. Không có quyền xóa ở cả ba bảng.
--
-- Rollback:
--   drop trigger if exists supplier_service_terms_guard on supplier_service_terms;
--   drop trigger if exists supplier_contacts_guard on supplier_contacts;
--   drop trigger if exists supplier_categories_guard on supplier_categories;
--   drop function if exists supplier_child_guard();
--   drop function if exists supplier_categories_guard();
--   drop policy if exists "supplier_categories_read" on supplier_categories;
--   drop policy if exists "supplier_categories_insert" on supplier_categories;
--   drop policy if exists "supplier_categories_update" on supplier_categories;
--   drop policy if exists "supplier_contacts_read" on supplier_contacts;
--   drop policy if exists "supplier_contacts_insert" on supplier_contacts;
--   drop policy if exists "supplier_contacts_update" on supplier_contacts;
--   drop policy if exists "supplier_service_terms_read" on supplier_service_terms;
--   drop policy if exists "supplier_service_terms_insert" on supplier_service_terms;
--   drop policy if exists "supplier_service_terms_update" on supplier_service_terms;
--   drop function if exists auth_can_see_suppliers();

-- Same rule as policy "suppliers_read" (policies/0036).
create or replace function auth_can_see_suppliers()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth_has_permission('supplier.read') or auth_has_permission('supplier.manage')
    or auth_has_permission('supplier.docs.read') or auth_has_permission('supplier.rates.read')
    or auth_has_permission('supplier.docs.manage')
$$;
revoke execute on function auth_can_see_suppliers() from public, anon;
grant execute on function auth_can_see_suppliers() to authenticated;

revoke execute on function supplier_category_keys_ok(uuid, text[]) from public, anon, authenticated;
revoke execute on function suppliers_check_lists() from public, anon, authenticated;
revoke execute on function supplier_contacts_primary() from public, anon, authenticated;
revoke execute on function supplier_contacts_sync_supplier() from public, anon, authenticated;
revoke execute on function suppliers_sync_primary_contact() from public, anon, authenticated;

alter table supplier_categories enable row level security;
alter table supplier_contacts enable row level security;
alter table supplier_service_terms enable row level security;
revoke all on supplier_categories, supplier_contacts, supplier_service_terms from anon;
revoke delete, truncate, references, trigger on supplier_categories, supplier_contacts, supplier_service_terms from authenticated;
grant select, insert, update on supplier_categories, supplier_contacts, supplier_service_terms to authenticated;

drop policy if exists "supplier_categories_read" on supplier_categories;
create policy "supplier_categories_read" on supplier_categories for select to authenticated
  using ((select auth_can_see_suppliers()) and website_id in (select auth_user_website_ids()));
drop policy if exists "supplier_categories_insert" on supplier_categories;
create policy "supplier_categories_insert" on supplier_categories for insert to authenticated
  with check (auth_has_permission('supplier.manage') and website_id in (select auth_user_website_ids()));
drop policy if exists "supplier_categories_update" on supplier_categories;
create policy "supplier_categories_update" on supplier_categories for update to authenticated
  using (auth_has_permission('supplier.manage') and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('supplier.manage') and website_id in (select auth_user_website_ids()));

drop policy if exists "supplier_contacts_read" on supplier_contacts;
create policy "supplier_contacts_read" on supplier_contacts for select to authenticated
  using ((select auth_can_see_suppliers()) and website_id in (select auth_user_website_ids()));
drop policy if exists "supplier_contacts_insert" on supplier_contacts;
create policy "supplier_contacts_insert" on supplier_contacts for insert to authenticated
  with check (auth_has_permission('supplier.manage') and website_id in (select auth_user_website_ids()));
drop policy if exists "supplier_contacts_update" on supplier_contacts;
create policy "supplier_contacts_update" on supplier_contacts for update to authenticated
  using (auth_has_permission('supplier.manage') and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('supplier.manage') and website_id in (select auth_user_website_ids()));

drop policy if exists "supplier_service_terms_read" on supplier_service_terms;
create policy "supplier_service_terms_read" on supplier_service_terms for select to authenticated
  using ((select auth_has_permission('supplier.terms.read')) and website_id in (select auth_user_website_ids()));
drop policy if exists "supplier_service_terms_insert" on supplier_service_terms;
create policy "supplier_service_terms_insert" on supplier_service_terms for insert to authenticated
  with check (auth_has_permission('supplier.manage') and auth_has_permission('supplier.terms.read')
              and website_id in (select auth_user_website_ids()));
drop policy if exists "supplier_service_terms_update" on supplier_service_terms;
create policy "supplier_service_terms_update" on supplier_service_terms for update to authenticated
  using (auth_has_permission('supplier.manage') and auth_has_permission('supplier.terms.read')
         and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('supplier.manage') and auth_has_permission('supplier.terms.read')
              and website_id in (select auth_user_website_ids()));

-- The key is stored in suppliers, contacts and terms: it never changes.
create or replace function supplier_categories_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.key is distinct from old.key or new.website_id is distinct from old.website_id then
    raise exception 'Khóa của nhóm nhà cung cấp không đổi được, hãy sửa tên' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function supplier_categories_guard() from public, anon, authenticated;
drop trigger if exists supplier_categories_guard on supplier_categories;
create trigger supplier_categories_guard before update on supplier_categories
  for each row execute function supplier_categories_guard();

-- Contacts and terms: right website, known groups, never moved to another supplier.
create or replace function supplier_child_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and (new.supplier_id is distinct from old.supplier_id or new.website_id is distinct from old.website_id) then
    raise exception 'Không chuyển được sang nhà cung cấp khác' using errcode = '23514';
  end if;
  if not exists (select 1 from suppliers s where s.id = new.supplier_id and s.website_id = new.website_id) then
    raise exception 'Nhà cung cấp không thuộc website này' using errcode = '23514';
  end if;
  if tg_table_name = 'supplier_contacts' then
    if not supplier_category_keys_ok(new.website_id, new.service_types) then
      raise exception 'Mảng phụ trách không có trong danh mục nhóm' using errcode = '23514';
    end if;
  elsif tg_op = 'UPDATE' and new.category_key is distinct from old.category_key then
    raise exception 'Không đổi mảng của dòng điều kiện, hãy nhập ở mảng kia' using errcode = '23514';
  end if;
  if auth.uid() is not null then
    new.updated_by := auth.uid();
    if tg_op = 'INSERT' then
      new.created_by := auth.uid();
      new.created_at := now();
    else
      new.created_by := old.created_by;
      new.created_at := old.created_at;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function supplier_child_guard() from public, anon, authenticated;
drop trigger if exists supplier_contacts_guard on supplier_contacts;
create trigger supplier_contacts_guard before insert or update on supplier_contacts
  for each row execute function supplier_child_guard();
drop trigger if exists supplier_service_terms_guard on supplier_service_terms;
create trigger supplier_service_terms_guard before insert or update on supplier_service_terms
  for each row execute function supplier_child_guard();
