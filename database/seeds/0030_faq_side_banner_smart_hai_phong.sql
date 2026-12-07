-- 0030_faq_side_banner_smart_hai_phong.sql
-- First tall banner beside the Q&A of service pages (owner request
-- 2026-12-07): the Smart Hải Phòng citizen-app standee from Trung tâm Xúc
-- tiến Du lịch TP Hải Phòng, image used unchanged, right column, live on
-- every page that has the rail. Not a paid placement, so no "Tài trợ"
-- label; neutral label "Thông tin hữu ích" instead.
-- Link = Google Play address encoded in the standee's QR code (App Store:
-- https://apps.apple.com/vn/app/smart-h%E1%BA%A3i-ph%C3%B2ng/id6651835939).
-- Staff can switch it off, edit or replace it in Admin → Banner quảng cáo.
--
-- Requires migrations/0034_promo_banner_faq_side.sql (committed first).
-- Safe to re-run: inserts only if no banner with this name exists yet.

insert into promo_banners (
  website_id, placement, name, image_desktop, image_mobile, alt, link_url,
  open_in_new_tab, is_sponsored, sponsor_name, badge_label, target_paths, position, is_active
)
select w.id, 'FAQ_SIDE_RIGHT', 'Ứng dụng Smart Hải Phòng (cột phải Hỏi đáp)',
  '/images/banner/smart-hai-phong-standee.webp', null,
  'Ứng dụng công dân số Smart Hải Phòng: quét mã tải ứng dụng trên App Store và Google Play',
  'https://play.google.com/store/apps/details?id=vn.vnpt.digo.vncitizens.tphaiphong&hl=vi',
  true, false, null, 'Thông tin hữu ích', '{}', 0, true
from websites w
where lower(w.domain) = 'minhviettravel.com'
  and not exists (
    select 1 from promo_banners b
    where b.website_id = w.id and b.name = 'Ứng dụng Smart Hải Phòng (cột phải Hỏi đáp)' and b.deleted_at is null
  );
