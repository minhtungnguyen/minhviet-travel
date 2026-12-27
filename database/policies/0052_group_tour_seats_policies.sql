-- 0052_group_tour_seats_policies.sql
-- Purpose: RLS + guards for migrations/0072_group_tour_seats.sql.
--   Nối tour với bảng: đúng quyền giá vốn đang có, vì phải nhìn bảng mới nối được:
--     xem = group_tour.cost.read, nối và bỏ nối = group_tour.cost.update.
--   Số chỗ: nhân viên có group_tour.read xem đủ (kể cả con số). Khách chỉ đọc
--   được cột tình trạng của tour đang đăng. Không ai ghi tay, chỉ máy chủ.
--
-- Rollback: xem migrations/0072.

alter table group_tour_sheet_links enable row level security;
alter table group_tour_seats enable row level security;
revoke all on group_tour_sheet_links, group_tour_seats from anon, authenticated;
grant select, delete on group_tour_sheet_links to authenticated;
grant insert (tour_id, price_sheet_id, program_key, program_tab, program_name) on group_tour_sheet_links to authenticated;
grant update (tour_id, price_sheet_id, program_key, program_tab, program_name) on group_tour_sheet_links to authenticated;
grant select on group_tour_seats to authenticated;
grant select (tour_id, departure_date, status, checked_at) on group_tour_seats to anon;
grant all on group_tour_sheet_links, group_tour_seats to service_role;

-- supplier_price_sheets has its own RLS (website + cost.read), so seeing the sheet is the website check.
drop policy if exists "group_tour_sheet_links_read" on group_tour_sheet_links;
create policy "group_tour_sheet_links_read" on group_tour_sheet_links for select to authenticated
  using ((select auth_has_permission('group_tour.cost.read')) and exists (select 1 from supplier_price_sheets s where s.id = price_sheet_id));
drop policy if exists "group_tour_sheet_links_insert" on group_tour_sheet_links;
create policy "group_tour_sheet_links_insert" on group_tour_sheet_links for insert to authenticated
  with check (auth_has_permission('group_tour.cost.update') and exists (select 1 from supplier_price_sheets s where s.id = price_sheet_id));
drop policy if exists "group_tour_sheet_links_update" on group_tour_sheet_links;
create policy "group_tour_sheet_links_update" on group_tour_sheet_links for update to authenticated
  using (auth_has_permission('group_tour.cost.update') and exists (select 1 from supplier_price_sheets s where s.id = price_sheet_id))
  with check (auth_has_permission('group_tour.cost.update') and exists (select 1 from supplier_price_sheets s where s.id = price_sheet_id));
drop policy if exists "group_tour_sheet_links_delete" on group_tour_sheet_links;
create policy "group_tour_sheet_links_delete" on group_tour_sheet_links for delete to authenticated
  using (auth_has_permission('group_tour.cost.update') and exists (select 1 from supplier_price_sheets s where s.id = price_sheet_id));

drop policy if exists "group_tour_seats_public_read" on group_tour_seats;
create policy "group_tour_seats_public_read" on group_tour_seats for select to anon
  using (exists (select 1 from group_tours t where t.id = tour_id and t.status = 'PUBLISHED' and t.deleted_at is null));
drop policy if exists "group_tour_seats_staff_read" on group_tour_seats;
create policy "group_tour_seats_staff_read" on group_tour_seats for select to authenticated
  using ((select auth_has_permission('group_tour.read')));

-- A tour only follows a table of its own supplier.
create or replace function group_tour_sheet_links_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from group_tours t join supplier_price_sheets s on s.id = new.price_sheet_id
    where t.id = new.tour_id and t.supplier_id = s.supplier_id and t.website_id = s.website_id
  ) then
    raise exception 'Bảng này không phải của nhà cung cấp tour' using errcode = '23514';
  end if;
  if auth.uid() is not null then
    new.linked_by := auth.uid();
    new.linked_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function group_tour_sheet_links_guard() from public, anon, authenticated;
drop trigger if exists group_tour_sheet_links_guard on group_tour_sheet_links;
create trigger group_tour_sheet_links_guard before insert or update on group_tour_sheet_links
  for each row execute function group_tour_sheet_links_guard();

-- Another supplier runs the tour now: the old one's seats no longer say anything.
create or replace function group_tours_forget_sheet_link()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from group_tour_sheet_links where tour_id = new.id;
  delete from group_tour_seats where tour_id = new.id;
  return null;
end;
$$;
revoke execute on function group_tours_forget_sheet_link() from public, anon, authenticated;
drop trigger if exists group_tours_forget_sheet_link on group_tours;
create trigger group_tours_forget_sheet_link after update of supplier_id on group_tours
  for each row when (old.supplier_id is distinct from new.supplier_id)
  execute function group_tours_forget_sheet_link();
