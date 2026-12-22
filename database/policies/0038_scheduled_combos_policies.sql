-- 0038_scheduled_combos_policies.sql
-- Purpose: RLS for database/migrations/0057_scheduled_combos.sql.
-- Permissions (seeded in database/seeds/0067_scheduled_combos.sql):
--   combo.read      xem combo (cả nháp), số chỗ còn, lịch sử nhập
--   combo.manage    thêm / sửa combo nháp, tải file nhà cung cấp lên để so sánh
--   combo.publish   đăng combo, DUYỆT giá và lịch của combo đang hiển thị
--
-- Public (anon): published combos and their open dates only. Never the
-- supplier, internal note, tab name or the number of seats.
--
-- Rollback:
--   drop trigger if exists combos_guard on combos;
--   drop function if exists combos_guard();
--   drop policy if exists "combos_public_read" on combos;
--   drop policy if exists "combos_staff_read" on combos;
--   drop policy if exists "combos_insert" on combos;
--   drop policy if exists "combos_update" on combos;
--   drop policy if exists "combo_departures_public_read" on combo_departures;
--   drop policy if exists "combo_departures_staff_read" on combo_departures;
--   drop policy if exists "combo_departures_insert" on combo_departures;
--   drop policy if exists "combo_departures_update" on combo_departures;
--   drop policy if exists "combo_departures_delete" on combo_departures;
--   drop policy if exists "combo_seats_read" on combo_departure_seats;
--   drop policy if exists "combo_seats_insert" on combo_departure_seats;
--   drop policy if exists "combo_seats_update" on combo_departure_seats;
--   drop policy if exists "combo_imports_read" on combo_imports;
--   drop policy if exists "combo_imports_insert" on combo_imports;
--   drop policy if exists "combo_imports_update" on combo_imports;
--   drop function if exists combo_write_allowed(uuid);
--   drop function if exists combo_departure_write_allowed(uuid);
--   drop function if exists combo_staff_access(uuid);

-- Helpers ---------------------------------------------------------------------
-- The combo belongs to a website this staff member works on.
create or replace function combo_staff_access(target uuid)
returns boolean language sql security definer set search_path = public stable
as $$
  select exists (select 1 from combos c where c.id = target and c.website_id in (select auth_user_website_ids()));
$$;
-- Dates and prices of a LIVE combo change the public site: publish right needed.
create or replace function combo_write_allowed(target uuid)
returns boolean language sql security definer set search_path = public stable
as $$
  select combo_staff_access(target) and (
    auth_has_permission('combo.publish')
    or (auth_has_permission('combo.manage')
        and not exists (select 1 from combos c where c.id = target and c.status = 'PUBLISHED'))
  );
$$;
create or replace function combo_departure_write_allowed(target uuid)
returns boolean language sql security definer set search_path = public stable
as $$
  select exists (select 1 from combo_departures d where d.id = target and combo_write_allowed(d.combo_id));
$$;
revoke execute on function combo_staff_access(uuid), combo_write_allowed(uuid), combo_departure_write_allowed(uuid) from public, anon;
grant execute on function combo_staff_access(uuid), combo_write_allowed(uuid), combo_departure_write_allowed(uuid) to authenticated;

-- combos ------------------------------------------------------------------------
alter table combos enable row level security;
revoke all on combos from anon;
revoke truncate, references, trigger on combos from authenticated;
grant select (
  id, website_id, slug, name, summary, departure_city, destination, components, carrier, price_classes, age_bands,
  highlights, includes, excludes, notes, cancellation_policy, gallery, low_seat_threshold, booking_cutoff_days,
  seats_fresh_hours, seats_checked_at, is_featured, position, seo_title, seo_description, status, published_at,
  created_at, updated_at, deleted_at
) on combos to anon;

drop policy if exists "combos_public_read" on combos;
create policy "combos_public_read" on combos
  for select to anon using (status = 'PUBLISHED' and deleted_at is null);
drop policy if exists "combos_staff_read" on combos;
create policy "combos_staff_read" on combos
  for select to authenticated
  using (auth_has_permission('combo.read') and website_id in (select auth_user_website_ids()));
drop policy if exists "combos_insert" on combos;
create policy "combos_insert" on combos
  for insert to authenticated
  with check ((auth_has_permission('combo.manage') or auth_has_permission('combo.publish')) and website_id in (select auth_user_website_ids()));
drop policy if exists "combos_update" on combos;
create policy "combos_update" on combos
  for update to authenticated
  using ((auth_has_permission('combo.manage') or auth_has_permission('combo.publish')) and website_id in (select auth_user_website_ids()))
  with check ((auth_has_permission('combo.manage') or auth_has_permission('combo.publish')) and website_id in (select auth_user_website_ids()));
-- No DELETE policy: a combo is archived or soft-deleted.

create or replace function combos_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Same website for the supplier, whoever writes.
  if new.supplier_id is not null and not exists (
       select 1 from suppliers s where s.id = new.supplier_id and s.website_id = new.website_id) then
    raise exception 'Nhà cung cấp không thuộc website của combo' using errcode = '23514';
  end if;
  if auth.uid() is not null then
    if (new.status = 'PUBLISHED' or (tg_op = 'UPDATE' and old.status = 'PUBLISHED'))
       and not auth_has_permission('combo.publish') then
      raise exception 'Missing permission: combo.publish' using errcode = '42501';
    end if;
    if new.supplier_id is distinct from (case when tg_op = 'UPDATE' then old.supplier_id end)
       and not (auth_has_permission('supplier.read') or auth_has_permission('supplier.manage')) then
      raise exception 'Missing permission: supplier.read' using errcode = '42501';
    end if;
  end if;
  if new.status = 'PUBLISHED' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function combos_guard() from public, anon, authenticated;
drop trigger if exists combos_guard on combos;
create trigger combos_guard before insert or update on combos
  for each row execute function combos_guard();

-- combo_departures ---------------------------------------------------------------
alter table combo_departures enable row level security;
revoke all on combo_departures from anon;
revoke truncate, references, trigger on combo_departures from authenticated;
grant select on combo_departures to anon;

drop policy if exists "combo_departures_public_read" on combo_departures;
create policy "combo_departures_public_read" on combo_departures
  for select to anon
  using (is_open and exists (select 1 from combos c where c.id = combo_id and c.status = 'PUBLISHED' and c.deleted_at is null));
drop policy if exists "combo_departures_staff_read" on combo_departures;
create policy "combo_departures_staff_read" on combo_departures
  for select to authenticated using (auth_has_permission('combo.read') and combo_staff_access(combo_id));
drop policy if exists "combo_departures_insert" on combo_departures;
create policy "combo_departures_insert" on combo_departures
  for insert to authenticated with check (combo_write_allowed(combo_id));
drop policy if exists "combo_departures_update" on combo_departures;
create policy "combo_departures_update" on combo_departures
  for update to authenticated using (combo_write_allowed(combo_id)) with check (combo_write_allowed(combo_id));
drop policy if exists "combo_departures_delete" on combo_departures;
create policy "combo_departures_delete" on combo_departures
  for delete to authenticated using (combo_write_allowed(combo_id));

-- combo_departure_seats: staff only ------------------------------------------------
alter table combo_departure_seats enable row level security;
revoke all on combo_departure_seats from anon;
revoke truncate, references, trigger on combo_departure_seats from authenticated;

drop policy if exists "combo_seats_read" on combo_departure_seats;
create policy "combo_seats_read" on combo_departure_seats
  for select to authenticated
  using (auth_has_permission('combo.read')
    and exists (select 1 from combo_departures d where d.id = departure_id and combo_staff_access(d.combo_id)));
drop policy if exists "combo_seats_insert" on combo_departure_seats;
create policy "combo_seats_insert" on combo_departure_seats
  for insert to authenticated with check (combo_departure_write_allowed(departure_id));
drop policy if exists "combo_seats_update" on combo_departure_seats;
create policy "combo_seats_update" on combo_departure_seats
  for update to authenticated using (combo_departure_write_allowed(departure_id)) with check (combo_departure_write_allowed(departure_id));

-- combo_imports ----------------------------------------------------------------------
alter table combo_imports enable row level security;
revoke all on combo_imports from anon;
revoke truncate, references, trigger, delete on combo_imports from authenticated;
-- What was compared cannot be edited afterwards: only the decision columns can.
revoke update on combo_imports from authenticated;
grant update (status, applied_keys, applied_by, applied_at) on combo_imports to authenticated;

drop policy if exists "combo_imports_read" on combo_imports;
create policy "combo_imports_read" on combo_imports
  for select to authenticated using (auth_has_permission('combo.read') and combo_staff_access(combo_id));
drop policy if exists "combo_imports_insert" on combo_imports;
create policy "combo_imports_insert" on combo_imports
  for insert to authenticated
  with check ((auth_has_permission('combo.manage') or auth_has_permission('combo.publish')) and combo_staff_access(combo_id)
    and status = 'PENDING' and created_by = (select auth.uid()));
drop policy if exists "combo_imports_update" on combo_imports;
create policy "combo_imports_update" on combo_imports
  for update to authenticated
  using (status = 'PENDING' and combo_write_allowed(combo_id))
  with check (combo_write_allowed(combo_id));
