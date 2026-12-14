-- 0034_group_tour_suppliers_pricing_policies.sql
-- Purpose: RLS for database/migrations/0052_group_tour_suppliers_pricing.sql.
-- Permissions (seeded in database/seeds/0052_group_tour_suppliers_pricing.sql):
--   supplier.read           xem danh sách nhà cung cấp, chọn NCC cho tour
--   supplier.manage         thêm / sửa / ngừng dùng nhà cung cấp
--   group_tour.cost.read    xem giá vốn tour ghép (SUPER_ADMIN, CEO, CHIEF_ACCOUNTANT, ACCOUNTANT)
--   group_tour.cost.update  nhập / sửa giá vốn tour ghép (cùng 4 vai trò)
--
-- Public (anon) gets the new PRICE-POLICY columns of group_tours only:
-- child_percent, infant_percent, infant_age_under, child_age_under,
-- group_discounts, compare_group, spec. supplier_id and internal_code stay staff-only.
--
-- Rollback:
--   drop trigger if exists group_tours_guard_supplier on group_tours;
--   drop function if exists group_tours_guard_supplier();
--   drop trigger if exists suppliers_guard_code on suppliers;
--   drop function if exists suppliers_guard_code();
--   drop policy if exists "suppliers_read" on suppliers;
--   drop policy if exists "suppliers_insert" on suppliers;
--   drop policy if exists "suppliers_update" on suppliers;
--   drop policy if exists "group_tour_costs_read" on group_tour_costs;
--   drop policy if exists "group_tour_costs_insert" on group_tour_costs;
--   drop policy if exists "group_tour_costs_update" on group_tour_costs;
--   drop policy if exists "group_tour_costs_delete" on group_tour_costs;
--   revoke select (child_percent, infant_percent, infant_age_under, child_age_under, group_discounts, compare_group, spec)
--     on group_tours from anon;

-- suppliers -------------------------------------------------------------------
alter table suppliers enable row level security;
revoke all on suppliers from anon;
revoke truncate, references, trigger on suppliers from authenticated;

drop policy if exists "suppliers_read" on suppliers;
create policy "suppliers_read" on suppliers
  for select to authenticated
  using (
    (auth_has_permission('supplier.read') or auth_has_permission('supplier.manage'))
    and website_id in (select auth_user_website_ids())
  );

drop policy if exists "suppliers_insert" on suppliers;
create policy "suppliers_insert" on suppliers
  for insert to authenticated
  with check (auth_has_permission('supplier.manage') and website_id in (select auth_user_website_ids()));

drop policy if exists "suppliers_update" on suppliers;
create policy "suppliers_update" on suppliers
  for update to authenticated
  using (auth_has_permission('supplier.manage') and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('supplier.manage') and website_id in (select auth_user_website_ids()));
-- No DELETE policy: set status = 'INACTIVE' so old tour codes keep their meaning.

-- The ký hiệu is part of every internal tour code: it cannot be changed once
-- a tour uses it (owner 14/12: mã tour cố định).
create or replace function suppliers_guard_code()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.code is distinct from old.code
     and exists (select 1 from group_tours t where t.supplier_id = old.id and t.internal_code is not null) then
    raise exception 'Supplier code % is already used in tour codes', old.code using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function suppliers_guard_code() from public, anon, authenticated;
drop trigger if exists suppliers_guard_code on suppliers;
create trigger suppliers_guard_code before update on suppliers
  for each row execute function suppliers_guard_code();

-- group_tours: public price-policy columns ------------------------------------
grant select (child_percent, infant_percent, infant_age_under, child_age_under, group_discounts, compare_group, spec)
  on group_tours to anon;

-- Choosing a supplier for a tour needs supplier.read (the tour editor already
-- needs group_tour.manage through policies/0017).
create or replace function group_tours_guard_supplier()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  -- Mã nội bộ: once saved it never changes (owner 14/12/2026).
  if tg_op = 'UPDATE' and old.internal_code is not null and new.internal_code is distinct from old.internal_code then
    raise exception 'Mã tour nội bộ đã lưu thì không đổi' using errcode = '23514';
  end if;
  -- Setting / changing / clearing the supplier or the internal code needs supplier.read.
  if (new.supplier_id is distinct from (case when tg_op = 'UPDATE' then old.supplier_id end)
      or new.internal_code is distinct from (case when tg_op = 'UPDATE' then old.internal_code end))
     and not (auth_has_permission('supplier.read') or auth_has_permission('supplier.manage')) then
    raise exception 'Missing permission: supplier.read' using errcode = '42501';
  end if;
  -- The supplier belongs to the tour's website, and the code starts with its ký hiệu.
  if new.supplier_id is not null and not exists (
       select 1 from suppliers s where s.id = new.supplier_id and s.website_id = new.website_id) then
    raise exception 'Nhà cung cấp không thuộc website của tour' using errcode = '23514';
  end if;
  if new.internal_code is not null and new.supplier_id is not null and not exists (
       select 1 from suppliers s where s.id = new.supplier_id and s.code = split_part(new.internal_code, '_', 1)) then
    raise exception 'Mã nội bộ phải bắt đầu bằng ký hiệu nhà cung cấp' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function group_tours_guard_supplier() from public, anon, authenticated;
drop trigger if exists group_tours_guard_supplier on group_tours;
create trigger group_tours_guard_supplier before insert or update on group_tours
  for each row execute function group_tours_guard_supplier();

-- group_tour_costs ------------------------------------------------------------
alter table group_tour_costs enable row level security;
revoke all on group_tour_costs from anon;
revoke truncate, references, trigger on group_tour_costs from authenticated;

drop policy if exists "group_tour_costs_read" on group_tour_costs;
create policy "group_tour_costs_read" on group_tour_costs
  for select to authenticated
  using (auth_has_permission('group_tour.cost.read'));

drop policy if exists "group_tour_costs_insert" on group_tour_costs;
create policy "group_tour_costs_insert" on group_tour_costs
  for insert to authenticated
  with check (auth_has_permission('group_tour.cost.update'));

drop policy if exists "group_tour_costs_update" on group_tour_costs;
create policy "group_tour_costs_update" on group_tour_costs
  for update to authenticated
  using (auth_has_permission('group_tour.cost.update'))
  with check (auth_has_permission('group_tour.cost.update'));

drop policy if exists "group_tour_costs_delete" on group_tour_costs;
create policy "group_tour_costs_delete" on group_tour_costs
  for delete to authenticated
  using (auth_has_permission('group_tour.cost.update'));
