-- 0044_group_tour_pickups_policies.sql
-- Purpose: RLS for database/migrations/0062_group_tour_pickups.sql.
-- No new permission:
--   group_tour.read      xem điểm đón của tour nháp, địa điểm đã ẩn
--   group_tour.manage    thêm / sửa điểm đón của tour nháp, danh mục khu vực và địa điểm
--   group_tour.publish   cần thêm khi tour đang hiển thị, hoặc khi sửa khu vực /
--                        địa điểm mà một tour đang hiển thị dùng (web đổi theo)
--   group_tour.cost.*    giá vốn theo điểm đón (SUPER_ADMIN, CEO, CHIEF_ACCOUNTANT, ACCOUNTANT)
--
-- Rollback:
--   drop trigger if exists pickup_areas_guard_live on pickup_areas;
--   drop trigger if exists pickup_places_guard_live on pickup_places;
--   drop function if exists pickup_catalogue_guard_live();
--   drop policy if exists "pickup_areas_public_read" on pickup_areas;
--   drop policy if exists "pickup_areas_staff_read" on pickup_areas;
--   drop policy if exists "pickup_areas_insert" on pickup_areas;
--   drop policy if exists "pickup_areas_update" on pickup_areas;
--   drop policy if exists "pickup_places_public_read" on pickup_places;
--   drop policy if exists "pickup_places_staff_read" on pickup_places;
--   drop policy if exists "pickup_places_insert" on pickup_places;
--   drop policy if exists "pickup_places_update" on pickup_places;
--   drop policy if exists "group_tour_pickups_public_read" on group_tour_pickups;
--   drop policy if exists "group_tour_pickups_staff_read" on group_tour_pickups;
--   drop policy if exists "group_tour_pickups_insert" on group_tour_pickups;
--   drop policy if exists "group_tour_pickups_update" on group_tour_pickups;
--   drop policy if exists "group_tour_pickups_delete" on group_tour_pickups;
--   drop policy if exists "group_tour_pickup_costs_read" on group_tour_pickup_costs;
--   drop policy if exists "group_tour_pickup_costs_insert" on group_tour_pickup_costs;
--   drop policy if exists "group_tour_pickup_costs_update" on group_tour_pickup_costs;
--   drop policy if exists "group_tour_pickup_costs_delete" on group_tour_pickup_costs;

alter table pickup_areas enable row level security;
alter table pickup_places enable row level security;
alter table group_tour_pickups enable row level security;
alter table group_tour_pickup_costs enable row level security;

-- Supabase grants every right on new tables to anon and authenticated by default.
revoke all on pickup_areas, pickup_places, group_tour_pickups, group_tour_pickup_costs from anon;
revoke truncate, references, trigger on pickup_areas, pickup_places, group_tour_pickups, group_tour_pickup_costs from authenticated;
revoke delete on pickup_areas, pickup_places from authenticated;
grant select, insert, update on pickup_areas, pickup_places to authenticated;
grant select, insert, update, delete on group_tour_pickups, group_tour_pickup_costs to authenticated;
grant select (id, website_id, name, slug, position, is_active) on pickup_areas to anon;
grant select (id, area_id, kind, name, address, map_url, is_active) on pickup_places to anon;
grant select on group_tour_pickups to anon;

-- Catalogue -----------------------------------------------------------------------
drop policy if exists "pickup_areas_public_read" on pickup_areas;
create policy "pickup_areas_public_read" on pickup_areas
  for select to anon, authenticated using (is_active);
drop policy if exists "pickup_areas_staff_read" on pickup_areas;
create policy "pickup_areas_staff_read" on pickup_areas
  for select to authenticated using (auth_has_permission('group_tour.read'));
drop policy if exists "pickup_areas_insert" on pickup_areas;
create policy "pickup_areas_insert" on pickup_areas
  for insert to authenticated
  with check (auth_has_permission('group_tour.manage') and website_id in (select auth_user_website_ids()));
drop policy if exists "pickup_areas_update" on pickup_areas;
create policy "pickup_areas_update" on pickup_areas
  for update to authenticated
  using (auth_has_permission('group_tour.manage') and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('group_tour.manage') and website_id in (select auth_user_website_ids()));

drop policy if exists "pickup_places_public_read" on pickup_places;
create policy "pickup_places_public_read" on pickup_places
  for select to anon, authenticated using (is_active);
drop policy if exists "pickup_places_staff_read" on pickup_places;
create policy "pickup_places_staff_read" on pickup_places
  for select to authenticated using (auth_has_permission('group_tour.read'));
drop policy if exists "pickup_places_insert" on pickup_places;
create policy "pickup_places_insert" on pickup_places
  for insert to authenticated
  with check (
    auth_has_permission('group_tour.manage')
    and exists (select 1 from pickup_areas a where a.id = area_id and a.website_id in (select auth_user_website_ids()))
  );
drop policy if exists "pickup_places_update" on pickup_places;
create policy "pickup_places_update" on pickup_places
  for update to authenticated
  using (
    auth_has_permission('group_tour.manage')
    and exists (select 1 from pickup_areas a where a.id = area_id and a.website_id in (select auth_user_website_ids()))
  )
  with check (
    auth_has_permission('group_tour.manage')
    and exists (select 1 from pickup_areas a where a.id = area_id and a.website_id in (select auth_user_website_ids()))
  );
-- No DELETE on the catalogue: set is_active = false.

-- Changing an area / a place that a live tour uses changes the public site.
create or replace function pickup_catalogue_guard_live()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare used boolean;
begin
  if auth.uid() is null or auth_has_permission('group_tour.publish') then
    return new;
  end if;
  -- is_default only steers the admin form, not the website.
  if (to_jsonb(new) - array['is_default', 'updated_at', 'updated_by'])
     = (to_jsonb(old) - array['is_default', 'updated_at', 'updated_by']) then
    return new;
  end if;
  if tg_table_name = 'pickup_areas' then
    select exists (select 1 from group_tour_pickups g join group_tours t on t.id = g.tour_id
      where g.area_id = old.id and t.status = 'PUBLISHED' and t.deleted_at is null) into used;
  else
    select exists (select 1 from group_tour_pickups g join group_tours t on t.id = g.tour_id
      where g.place_id = old.id and t.status = 'PUBLISHED' and t.deleted_at is null) into used;
  end if;
  if used then
    raise exception 'Missing permission: group_tour.publish' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function pickup_catalogue_guard_live() from public, anon, authenticated;
drop trigger if exists pickup_areas_guard_live on pickup_areas;
create trigger pickup_areas_guard_live before update on pickup_areas
  for each row execute function pickup_catalogue_guard_live();
drop trigger if exists pickup_places_guard_live on pickup_places;
create trigger pickup_places_guard_live before update on pickup_places
  for each row execute function pickup_catalogue_guard_live();

-- Pickup points of a tour: same rule as departure dates (policies/0017) ------------
drop policy if exists "group_tour_pickups_public_read" on group_tour_pickups;
create policy "group_tour_pickups_public_read" on group_tour_pickups
  for select to anon, authenticated
  using (exists (
    select 1 from group_tours t
    where t.id = group_tour_pickups.tour_id and t.status = 'PUBLISHED' and t.deleted_at is null
  ));
drop policy if exists "group_tour_pickups_staff_read" on group_tour_pickups;
create policy "group_tour_pickups_staff_read" on group_tour_pickups
  for select to authenticated using (auth_has_permission('group_tour.read'));
drop policy if exists "group_tour_pickups_insert" on group_tour_pickups;
create policy "group_tour_pickups_insert" on group_tour_pickups
  for insert to authenticated with check (group_tour_departure_write_allowed(tour_id));
drop policy if exists "group_tour_pickups_update" on group_tour_pickups;
create policy "group_tour_pickups_update" on group_tour_pickups
  for update to authenticated
  using (group_tour_departure_write_allowed(tour_id))
  with check (group_tour_departure_write_allowed(tour_id));
drop policy if exists "group_tour_pickups_delete" on group_tour_pickups;
create policy "group_tour_pickups_delete" on group_tour_pickups
  for delete to authenticated using (group_tour_departure_write_allowed(tour_id));

-- Giá vốn theo điểm đón --------------------------------------------------------------
drop policy if exists "group_tour_pickup_costs_read" on group_tour_pickup_costs;
create policy "group_tour_pickup_costs_read" on group_tour_pickup_costs
  for select to authenticated using (auth_has_permission('group_tour.cost.read'));
drop policy if exists "group_tour_pickup_costs_insert" on group_tour_pickup_costs;
create policy "group_tour_pickup_costs_insert" on group_tour_pickup_costs
  for insert to authenticated with check (auth_has_permission('group_tour.cost.update'));
drop policy if exists "group_tour_pickup_costs_update" on group_tour_pickup_costs;
create policy "group_tour_pickup_costs_update" on group_tour_pickup_costs
  for update to authenticated
  using (auth_has_permission('group_tour.cost.update'))
  with check (auth_has_permission('group_tour.cost.update'));
drop policy if exists "group_tour_pickup_costs_delete" on group_tour_pickup_costs;
create policy "group_tour_pickup_costs_delete" on group_tour_pickup_costs
  for delete to authenticated using (auth_has_permission('group_tour.cost.update'));
