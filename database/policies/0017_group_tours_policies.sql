-- 0017_group_tours_policies.sql
-- Purpose: RLS + publish guard for database/migrations/0031_group_tours.sql.
-- Same model as the showroom (policies/0009).
--
-- Permissions (seeded in database/seeds/0024_group_tours.sql):
--   group_tour.read     view drafts, internal notes and all dates in the admin
--   group_tour.manage   create / edit / hide tours and their departure dates,
--                       bulk import as drafts
--   group_tour.publish  put a tour live, or edit a tour (or its dates) that is live
--
-- Policies are OR-ed, so the "manage" UPDATE policy alone would let an
-- editor publish. A BEFORE trigger checks group_tour.publish on every
-- status change made by a signed-in user, whatever policy let it through.

-- group_tours ----------------------------------------------------------------
alter table group_tours enable row level security;

create policy "public_read_published_group_tours" on group_tours
  for select to anon, authenticated
  using (status = 'PUBLISHED' and deleted_at is null);
create policy "staff_read_all_group_tours" on group_tours
  for select to authenticated using (auth_has_permission('group_tour.read'));
create policy "staff_insert_group_tours" on group_tours
  for insert to authenticated
  with check (auth_has_permission('group_tour.manage'));
create policy "staff_update_group_tours" on group_tours
  for update to authenticated
  using (auth_has_permission('group_tour.manage') or auth_has_permission('group_tour.publish'))
  with check (auth_has_permission('group_tour.manage') or auth_has_permission('group_tour.publish'));
-- No DELETE policy: tours are archived or soft-deleted (deleted_at) via UPDATE.

-- internal_note and source_ref are staff-only: anon may read every other column.
revoke select on group_tours from anon;
grant select (
  id, website_id, market, code, slug, name, route, summary, duration_days, duration_nights,
  departure_cities, region, countries, destinations, themes, transport_modes, carrier,
  transport_legs, transport_note, hotel_stars_min, hotel_stars_max, hotel_note, group_size_note,
  single_supplement_note, recurrence, price_options, highlights, itinerary, includes, excludes, child_policy, notes,
  cancellation_policy, gallery, is_featured, position, status, seo_title, seo_description,
  published_at, created_at, updated_at, deleted_at
) on group_tours to anon;

create or replace function group_tours_guard_publish()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Service role / migrations / seeds run without auth.uid(): not guarded.
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status = 'PUBLISHED' and not auth_has_permission('group_tour.publish') then
      raise exception 'Missing permission: group_tour.publish' using errcode = '42501';
    end if;
    if new.status = 'PUBLISHED' and new.published_at is null then
      new.published_at := now();
    end if;
    return new;
  end if;

  if (new.status is distinct from old.status)
     and (new.status = 'PUBLISHED' or old.status = 'PUBLISHED')
     and not auth_has_permission('group_tour.publish') then
    raise exception 'Missing permission: group_tour.publish' using errcode = '42501';
  end if;

  -- Editing a tour that is live changes the public site: publish right too.
  if old.status = 'PUBLISHED' and new.status = 'PUBLISHED'
     and not auth_has_permission('group_tour.publish') then
    raise exception 'Missing permission: group_tour.publish' using errcode = '42501';
  end if;

  if new.status = 'PUBLISHED' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

revoke execute on function group_tours_guard_publish() from public, anon, authenticated;

create trigger group_tours_guard_publish
  before insert or update on group_tours
  for each row execute function group_tours_guard_publish();

-- group_tour_departures ------------------------------------------------------
alter table group_tour_departures enable row level security;

-- Public sees the dates of published tours only (past dates are filtered
-- by the site, not here, so staff tooling and tests see the same rows).
create policy "public_read_departures_of_published_tours" on group_tour_departures
  for select to anon, authenticated
  using (
    status <> 'CANCELLED'
    and exists (
      select 1 from group_tours t
      where t.id = group_tour_departures.tour_id
        and t.status = 'PUBLISHED'
        and t.deleted_at is null
    )
  );
create policy "staff_read_all_departures" on group_tour_departures
  for select to authenticated using (auth_has_permission('group_tour.read'));

-- Writing a date of a live tour changes the public site, so it needs the
-- publish right; dates of drafts only need manage.
create or replace function group_tour_departure_write_allowed(target_tour uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select auth_has_permission('group_tour.manage')
    and (
      auth_has_permission('group_tour.publish')
      or not exists (select 1 from group_tours t where t.id = target_tour and t.status = 'PUBLISHED')
    );
$$;
revoke execute on function group_tour_departure_write_allowed(uuid) from public, anon;
grant execute on function group_tour_departure_write_allowed(uuid) to authenticated;

create policy "staff_insert_departures" on group_tour_departures
  for insert to authenticated
  with check (group_tour_departure_write_allowed(tour_id));
create policy "staff_update_departures" on group_tour_departures
  for update to authenticated
  using (group_tour_departure_write_allowed(tour_id))
  with check (group_tour_departure_write_allowed(tour_id));
create policy "staff_delete_departures" on group_tour_departures
  for delete to authenticated
  using (group_tour_departure_write_allowed(tour_id));
