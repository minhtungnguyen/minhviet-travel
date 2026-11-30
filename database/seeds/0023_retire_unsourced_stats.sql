-- 0023_retire_unsourced_stats.sql
-- Purpose (homepage brief, item 03 "Rà soát nội dung và số liệu"):
-- the stat tiles on Trang chủ, Giới thiệu, /mice and /tour-thiet-ke now
-- come from one place, Admin → Nội dung trang → Trang chủ → "Dải số liệu
-- & đối tác" (confirmed figures only: 50+ khách hàng doanh nghiệp,
-- 20 – 300 khách mỗi đoàn, điều hành 24/7). The three Cài đặt → stats.*
-- fields are no longer read by the website; "10K+ lượt khách" and
-- "150+ đối tác" had no source.
--
-- Data only, no schema change. Safe to re-run. Apply after 0016 and 0022.
-- Values already saved in Admin are left untouched (kept for reference).

update setting_definitions
set description = 'Không còn hiển thị trên web. Số liệu sửa tại Nội dung trang → Trang chủ → Dải số liệu & đối tác.'
where key in ('stats.enterprise_clients', 'stats.travelers_thousands', 'stats.partners');
