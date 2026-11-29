-- 0009_showroom_policies.sql
-- Purpose: RLS + publish guard for database/migrations/0022_showroom.sql.
-- Numbered 0009: 0007 is the RBAC fix (PR #3), 0008/0008b the Content Hub.
--
-- Permissions (seeded in database/seeds/0014_showroom.sql):
--   showroom.read     view drafts and internal notes in the admin
--   showroom.manage   create / edit / archive cruises, hotels and areas
--   showroom.publish  put an item live, or edit an item that is live
--
-- Same lesson as the Content Hub (CONTENT-HUB-AUDIT.md §7.2): policies are
-- OR-ed, so the "manage" UPDATE policy alone would let an editor publish.
-- A BEFORE trigger checks showroom.publish on every status change made by
-- a signed-in user, whatever policy let the row through.

-- showroom_areas -------------------------------------------------------------
alter table showroom_areas enable row level security;

create policy "public_read_active_showroom_areas" on showroom_areas
  for select to anon, authenticated
  using (status = 'ACTIVE');
create policy "staff_read_all_showroom_areas" on showroom_areas
  for select to authenticated using (auth_has_permission('showroom.read'));
create policy "staff_write_showroom_areas" on showroom_areas
  for all to authenticated
  using (auth_has_permission('showroom.manage'))
  with check (auth_has_permission('showroom.manage'));

-- showroom_items -------------------------------------------------------------
alter table showroom_items enable row level security;

create policy "public_read_published_showroom_items" on showroom_items
  for select to anon, authenticated
  using (status = 'PUBLISHED' and deleted_at is null);
create policy "staff_read_all_showroom_items" on showroom_items
  for select to authenticated using (auth_has_permission('showroom.read'));
create policy "staff_insert_showroom_items" on showroom_items
  for insert to authenticated
  with check (auth_has_permission('showroom.manage'));
create policy "staff_update_showroom_items" on showroom_items
  for update to authenticated
  using (auth_has_permission('showroom.manage') or auth_has_permission('showroom.publish'))
  with check (auth_has_permission('showroom.manage') or auth_has_permission('showroom.publish'));
-- No DELETE policy: items are archived or soft-deleted (deleted_at) via UPDATE.

-- verification_note is staff-only: anon may read every other column.
revoke select on showroom_items from anon;
grant select (
  id, website_id, kind, area_id, slug, name, tagline, summary, description,
  class_label, facts, amenities, room_types, itinerary, location, gallery,
  sources, is_featured, position, status, seo_title, seo_description,
  published_at, created_at, updated_at, deleted_at
) on showroom_items to anon;

create or replace function showroom_items_guard_publish()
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
    if new.status = 'PUBLISHED' and not auth_has_permission('showroom.publish') then
      raise exception 'Missing permission: showroom.publish' using errcode = '42501';
    end if;
    if new.status = 'PUBLISHED' and new.published_at is null then
      new.published_at := now();
    end if;
    return new;
  end if;

  if (new.status is distinct from old.status)
     and (new.status = 'PUBLISHED' or old.status = 'PUBLISHED')
     and not auth_has_permission('showroom.publish') then
    raise exception 'Missing permission: showroom.publish' using errcode = '42501';
  end if;

  -- Editing an item that is live changes the public site: publish right too.
  if old.status = 'PUBLISHED' and new.status = 'PUBLISHED'
     and not auth_has_permission('showroom.publish') then
    raise exception 'Missing permission: showroom.publish' using errcode = '42501';
  end if;

  if new.status = 'PUBLISHED' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

-- Trigger-only helper: not callable through the REST RPC endpoint
-- (same hardening as policies_0008b for the Content Hub guard).
revoke execute on function showroom_items_guard_publish() from public, anon, authenticated;

create trigger showroom_items_guard_publish
  before insert or update on showroom_items
  for each row execute function showroom_items_guard_publish();
