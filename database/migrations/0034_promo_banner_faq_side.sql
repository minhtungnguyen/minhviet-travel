-- 0034_promo_banner_faq_side.sql
-- Purpose: tall side banners beside the Q&A (Hỏi đáp) block of service
-- pages, managed in Admin → Banner quảng cáo like every other placement
-- (image, link, run dates, rotation, counters, page targeting).
--
--   FAQ_SIDE_LEFT   empty space left of the Q&A (centred Q&A pages)
--   FAQ_SIDE_RIGHT  empty space right of the Q&A (also MICE, Tour thiết kế)
--
-- Plus badge_label: a neutral corner label for banners that are NOT paid
-- (e.g. "Thông tin hữu ích" for a public-service app), shown only when
-- is_sponsored is false. Paid banners keep the "Tài trợ" label.
--
-- Additive only: new enum values and one nullable column; no row, policy or
-- function changes (existing RLS on promo_banners covers both). Run this
-- BEFORE deploying the code that selects badge_label, and before seed 0030
-- (a new enum value cannot be used in the transaction that adds it).
-- Then run policies/0020_promo_banner_badge_label_anon_read.sql (anon has
-- column-level grants only).

alter type promo_banner_placement add value if not exists 'FAQ_SIDE_LEFT';
alter type promo_banner_placement add value if not exists 'FAQ_SIDE_RIGHT';

alter table promo_banners add column if not exists badge_label text;
alter table promo_banners drop constraint if exists promo_banners_badge_label_len;
alter table promo_banners add constraint promo_banners_badge_label_len
  check (badge_label is null or char_length(badge_label) <= 40);
