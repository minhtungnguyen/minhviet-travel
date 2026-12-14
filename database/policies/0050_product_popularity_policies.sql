-- 0050_product_popularity_policies.sql
-- RLS + grants for migrations/0070_product_popularity.sql.
--
--   product_engagement_daily  staff who can read leads may read the counts
--                             (Admin → Sản phẩm được quan tâm). No one writes
--                             except the service role.
--   product_engagement_seen   service role only (visitor hashes never leave
--                             the server).
--   product_popularity_tags   the public site may read which product has which
--                             tag (product_type, product_key, tag, label), never
--                             the numbers. Staff who can read leads see all.
--   record_product_engagement service role only.
--
-- Rollback:
--   drop policy if exists "public_read_product_popularity_tags" on product_popularity_tags;
--   drop policy if exists "staff_read_product_popularity_tags" on product_popularity_tags;
--   drop policy if exists "staff_read_product_engagement_daily" on product_engagement_daily;
--   (then the rollback block of migrations/0070)
--
-- Safe to re-run.

alter table product_engagement_daily enable row level security;
alter table product_engagement_seen enable row level security;
alter table product_popularity_tags enable row level security;

revoke all on product_engagement_daily from anon, authenticated;
revoke all on product_engagement_seen from anon, authenticated;
revoke all on product_popularity_tags from anon, authenticated;

grant select on product_engagement_daily to authenticated;
grant select on product_popularity_tags to authenticated;
grant select (website_id, product_type, product_key, tag, label) on product_popularity_tags to anon;
grant all on product_engagement_daily, product_engagement_seen, product_popularity_tags to service_role;

drop policy if exists "staff_read_product_engagement_daily" on product_engagement_daily;
create policy "staff_read_product_engagement_daily" on product_engagement_daily
  for select to authenticated using (auth_has_permission('forms.submission.read'));

drop policy if exists "staff_read_product_popularity_tags" on product_popularity_tags;
create policy "staff_read_product_popularity_tags" on product_popularity_tags
  for select to authenticated using (auth_has_permission('forms.submission.read'));

drop policy if exists "public_read_product_popularity_tags" on product_popularity_tags;
create policy "public_read_product_popularity_tags" on product_popularity_tags
  for select to anon using (true);

revoke execute on function record_product_engagement(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function record_product_engagement(uuid, text, text, text, text) to service_role;
