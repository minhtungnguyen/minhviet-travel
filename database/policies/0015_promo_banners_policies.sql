-- 0015_promo_banners_policies.sql
-- Purpose: RLS for database/migrations/0026_promo_banners.sql.
--
-- Permissions (seeded in database/seeds/0018_promo_banners.sql):
--   cms.banner.read    see every banner and its view/click numbers in Admin
--   cms.banner.manage  create, edit, switch off and delete banners

alter table promo_banners enable row level security;

-- Visitors only ever see banners that are switched on and inside their dates.
create policy "public_read_live_promo_banners" on promo_banners
  for select to anon, authenticated
  using (
    is_active and deleted_at is null
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now())
  );
create policy "staff_read_all_promo_banners" on promo_banners
  for select to authenticated using (auth_has_permission('cms.banner.read'));
create policy "staff_insert_promo_banners" on promo_banners
  for insert to authenticated with check (auth_has_permission('cms.banner.manage'));
create policy "staff_update_promo_banners" on promo_banners
  for update to authenticated
  using (auth_has_permission('cms.banner.manage'))
  with check (auth_has_permission('cms.banner.manage'));
-- No DELETE policy: banners are soft-deleted (deleted_at) so their numbers stay.

-- Staff-only columns hidden from anon.
revoke select on promo_banners from anon;
grant select (
  id, website_id, placement, image_desktop, image_mobile, alt, link_url,
  open_in_new_tab, is_sponsored, sponsor_name, utm_source, utm_medium,
  utm_campaign, target_paths, starts_at, ends_at, position, is_active, deleted_at
) on promo_banners to anon;

revoke execute on function track_promo_banner(uuid, text) from public;
grant execute on function track_promo_banner(uuid, text) to anon, authenticated;
