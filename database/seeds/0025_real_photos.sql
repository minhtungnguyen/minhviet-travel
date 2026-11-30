-- 0025_real_photos.sql
-- Purpose: the website no longer ships AI/stock pictures that looked like
-- Minh Việt's own events (brand-group, brand-flatlay, editorial-mice,
-- enterprise-mice, editorial-hero, brand-signing, brand-leadership,
-- mice-audience-vietnam, mice-team-asia, combo/doanh-nghiep, combo/nhom-ban).
-- Those files were deleted from /public, so rows already in the database
-- that still point at them are switched to Minh Việt's real photos.
--
-- Data only, no schema change. Safe to re-run: it only touches rows whose
-- image is still one of the deleted files, so a picture already changed
-- in Admin is left alone.

update content_articles set cover_image_path = '/images/ho-so-nang-luc/doi-tac-1.webp'
where cover_image_path in ('/editorial-mice.webp', '/brand-signing.webp', '/brand-leadership.webp', '/mice-audience-vietnam.jpg', '/mice-team-asia.jpg');

update content_articles set cover_image_path = '/images/ho-so-nang-luc/doanh-nghiep-1.webp'
where cover_image_path in ('/enterprise-mice.webp', '/brand-group.webp', '/images/combo/doanh-nghiep.jpg');

update content_articles set cover_image_path = '/images/ho-so-nang-luc/khach-hang-1.webp'
where cover_image_path = '/images/combo/nhom-ban.jpg';

update content_articles set cover_image_path = '/images/hero/ha-long-bay.jpg'
where cover_image_path in ('/editorial-hero.webp', '/brand-flatlay.webp');
