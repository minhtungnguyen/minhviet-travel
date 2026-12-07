-- 0020_promo_banner_badge_label_anon_read.sql
-- promo_banners uses column-level SELECT grants for anon (policies/0015).
-- migrations/0034 added badge_label, which the public site reads, so anon
-- needs SELECT on it too; without this every banner query fails and all
-- banner slots stay empty. Applied to production 2026-12-07 ~16:30Z right
-- after 0034. Safe to re-run.

grant select (badge_label) on promo_banners to anon;
