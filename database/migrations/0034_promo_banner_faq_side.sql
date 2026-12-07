-- 0034_promo_banner_faq_side.sql
-- Purpose: two new banner placements for tall side banners beside the
-- Q&A (Hỏi đáp) block of service pages, managed in Admin → Banner quảng cáo
-- like every other placement (image, link, run dates, rotation, counters,
-- "Tài trợ" label, page targeting).
--
--   FAQ_SIDE_LEFT   empty space left of the Q&A (centred Q&A pages)
--   FAQ_SIDE_RIGHT  empty space right of the Q&A (also MICE, Tour thiết kế)
--
-- Additive only: adds enum values, touches no row, table, policy or
-- function. Existing RLS on promo_banners already covers the new values.
-- ALTER TYPE ... ADD VALUE cannot run inside a transaction block that then
-- uses the new value; nothing here uses it, and IF NOT EXISTS makes a
-- re-run harmless.

alter type promo_banner_placement add value if not exists 'FAQ_SIDE_LEFT';
alter type promo_banner_placement add value if not exists 'FAQ_SIDE_RIGHT';
