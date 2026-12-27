-- 0043_group_tour_code_mv_prefix.sql
-- Purpose: group_tours_guard_supplier() now expects MV_<KÝ HIỆU NCC>_<NƯỚC>_<SỐ>
-- (migration 0061). Only the ký hiệu check changed from policies/0034; the
-- frozen-code and supplier.read checks are the same. The trigger stays as is.
--
-- Rollback: revoke select (internal_code) on group_tours from anon; then re-run the group_tours_guard_supplier() block of policies/0034
-- together with the rollback of migration 0061.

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
  -- The supplier belongs to the tour's website, and the code is MV_<its ký hiệu>_...
  if new.supplier_id is not null and not exists (
       select 1 from suppliers s where s.id = new.supplier_id and s.website_id = new.website_id) then
    raise exception 'Nhà cung cấp không thuộc website của tour' using errcode = '23514';
  end if;
  if new.internal_code is not null and new.supplier_id is not null and not exists (
       select 1 from suppliers s where s.id = new.supplier_id and new.internal_code like 'MV\_' || s.code || '\_%') then
    raise exception 'Mã nội bộ phải bắt đầu bằng MV_ và ký hiệu nhà cung cấp' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function group_tours_guard_supplier() from public, anon, authenticated;

-- Owner 27/12/2026: customers see the full tour code (published tours only, RLS).
-- supplier_id and the suppliers table stay staff-only.
grant select (internal_code) on group_tours to anon;
