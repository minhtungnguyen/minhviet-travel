-- 0016_site_info_settings.sql
-- Purpose: every company fact the public site shows (header, footer,
-- popup, Liên hệ, call buttons, JSON-LD, About figures) is edited in
-- Admin → Cài đặt. Read by lib/site-info/get-site-info.ts; the key list
-- lives in lib/site-info/site-info.ts (SITE_INFO_KEYS).
--
-- Safe to re-run:
-- * definitions: insert new keys; for existing keys only the Vietnamese
--   label (description) and visibility are refreshed.
-- * values: inserted only where none exists yet, so a re-run never
--   overwrites what someone saved in Admin. The one exception is the old
--   placeholder rows from 0004 ("1900 xxxx", "Hà Nội, Việt Nam",
--   "booking@minhviettravel.com"), which are replaced by the confirmed
--   official values only while they still hold that exact placeholder.
--
-- Values copied from what the site shows today (constants/seo.ts), so
-- applying this changes nothing visible. Hotline phụ 0973 421 858 and the
-- landline (0225) 662 7777 are shown today but not yet re-confirmed by
-- Minh Việt; Admin can clear them (empty = hidden on the site).

insert into setting_definitions (key, namespace, value_type, default_value, description, is_secret, visibility) values
  ('company.legal_name', 'company', 'STRING', '""'::jsonb, 'Tên pháp lý công ty (footer, dữ liệu SEO).', false, 'PUBLIC'),
  ('company.hotline', 'company', 'STRING', '""'::jsonb, 'Hotline chính (header, footer, nút Gọi ngay). Ví dụ: 0934 368 132', false, 'PUBLIC'),
  ('company.hotline_secondary', 'company', 'STRING', '""'::jsonb, 'Hotline phụ (popup Thông báo, trang Liên hệ). Để trống để ẩn.', false, 'PUBLIC'),
  ('company.landline', 'company', 'STRING', '""'::jsonb, 'Số máy bàn văn phòng (footer, trang Liên hệ). Để trống để ẩn.', false, 'PUBLIC'),
  ('company.email', 'company', 'STRING', '""'::jsonb, 'Email liên hệ hiển thị trên web.', false, 'PUBLIC'),
  ('company.address', 'company', 'STRING', '""'::jsonb, 'Địa chỉ văn phòng đầy đủ (footer, trang Liên hệ).', false, 'PUBLIC'),
  ('company.street_address', 'company', 'STRING', '""'::jsonb, 'Địa chỉ không gồm tỉnh/thành, dùng cho dữ liệu SEO (Google).', false, 'PUBLIC'),
  ('company.address_locality', 'company', 'STRING', '""'::jsonb, 'Tỉnh/thành phố của văn phòng, dùng cho dữ liệu SEO.', false, 'PUBLIC'),
  ('company.website_display', 'company', 'STRING', '""'::jsonb, 'Tên miền hiển thị ở footer.', false, 'PUBLIC'),
  ('company.office_hours', 'company', 'STRING', '""'::jsonb, 'Giờ làm việc văn phòng (trang Liên hệ). Để trống để ẩn.', false, 'PUBLIC'),
  ('website.support_hours', 'website', 'STRING', '""'::jsonb, 'Giờ trực hotline, hiện cạnh chữ "Hotline" ở header/footer. Ví dụ: 24/7', false, 'PUBLIC'),
  ('company.social_zalo', 'company', 'STRING', '""'::jsonb, 'Link Zalo tư vấn (nút Zalo, mã QR "Zalo tư vấn"). Đổi link thì mã QR tự tạo lại.', false, 'PUBLIC'),
  ('company.zalo_group_url', 'company', 'STRING', '""'::jsonb, 'Link nhóm Zalo ưu đãi (mã QR "Nhóm ưu đãi"). Để trống để ẩn.', false, 'PUBLIC'),
  ('company.zalo_oa_url', 'company', 'STRING', '""'::jsonb, 'Link Zalo OA chính thức (mã QR "Zalo OA"). Để trống để ẩn.', false, 'PUBLIC'),
  ('company.social_facebook', 'company', 'STRING', '""'::jsonb, 'Link Fanpage Facebook (biểu tượng footer, mã QR "Fanpage").', false, 'PUBLIC'),
  ('company.social_youtube', 'company', 'STRING', '""'::jsonb, 'Link kênh YouTube (biểu tượng footer). Để trống để ẩn.', false, 'PUBLIC'),
  ('company.social_linkedin', 'company', 'STRING', '""'::jsonb, 'Link trang LinkedIn (biểu tượng footer). Để trống để ẩn.', false, 'PUBLIC'),
  ('company.map_url', 'company', 'STRING', '""'::jsonb, 'Link bản đồ chỉ đường tới văn phòng (mã QR "Chỉ đường").', false, 'PUBLIC'),
  ('stats.group_years', 'stats', 'NUMBER', '0'::jsonb, 'Số năm hoạt động của Minh Việt (tập đoàn).', false, 'PUBLIC'),
  ('stats.brand_years', 'stats', 'NUMBER', '0'::jsonb, 'Số năm của thương hiệu Minh Việt Travel.', false, 'PUBLIC'),
  ('stats.enterprise_clients', 'stats', 'NUMBER', '0'::jsonb, 'Số doanh nghiệp đã phục vụ (hiển thị "50+").', false, 'PUBLIC'),
  ('stats.travelers_thousands', 'stats', 'NUMBER', '0'::jsonb, 'Lượt khách đã phục vụ, tính theo nghìn (10 = "10K+").', false, 'PUBLIC'),
  ('stats.partners', 'stats', 'NUMBER', '0'::jsonb, 'Số đối tác lưu trú, vận chuyển (hiển thị "150+").', false, 'PUBLIC')
on conflict (key) do update set description = excluded.description, visibility = excluded.visibility;

-- Replace the 0004 placeholders, but only while they are still placeholders.
update setting_values sv
set value = v.value
from setting_definitions sd,
  (values
    ('company.hotline', '"1900 xxxx"'::jsonb, '"0934 368 132"'::jsonb),
    ('company.address', '"Hà Nội, Việt Nam"'::jsonb, '"Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Gia Viên, Hải Phòng"'::jsonb),
    ('company.email', '"booking@minhviettravel.com"'::jsonb, '"info@minhviettravel.com"'::jsonb)
  ) as v(key, placeholder, value)
where sd.key = v.key
  and sv.setting_definition_id = sd.id
  and sv.scope_level = 'ORGANIZATION'
  and sv.scope_resource_id = '00000000-0000-4000-8000-000000000001'
  and sv.value = v.placeholder;

insert into setting_values (setting_definition_id, scope_level, scope_resource_id, value)
select sd.id, 'ORGANIZATION', '00000000-0000-4000-8000-000000000001', v.value
from setting_definitions sd
join (values
  ('company.legal_name', '"Công ty Cổ phần Thương mại & Dịch vụ Du lịch Minh Việt"'::jsonb),
  ('company.hotline', '"0934 368 132"'::jsonb),
  ('company.hotline_secondary', '"0973 421 858"'::jsonb),
  ('company.landline', '"(0225) 662 7777"'::jsonb),
  ('company.email', '"info@minhviettravel.com"'::jsonb),
  ('company.address', '"Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Gia Viên, Hải Phòng"'::jsonb),
  ('company.street_address', '"Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Gia Viên"'::jsonb),
  ('company.address_locality', '"Hải Phòng"'::jsonb),
  ('company.website_display', '"www.minhviettravel.com"'::jsonb),
  ('company.office_hours', '"Thứ 2 – Thứ 7: 8:00 – 18:00"'::jsonb),
  ('website.support_hours', '"24/7"'::jsonb),
  ('company.social_zalo', '"https://zaloapp.com/qr/p/rrqyoptg9pag"'::jsonb),
  ('company.zalo_group_url', '"https://zaloapp.com/qr/g/iqjkjm489?src=qr"'::jsonb),
  ('company.zalo_oa_url', '"https://scan.page/aQ8dlR"'::jsonb),
  ('company.social_facebook', '"https://scan.page/CfStf3"'::jsonb),
  ('company.social_youtube', '""'::jsonb),
  ('company.social_linkedin', '""'::jsonb),
  ('company.map_url', '"https://scan.page/bVpP3F"'::jsonb),
  ('stats.group_years', '13'::jsonb),
  ('stats.brand_years', '5'::jsonb),
  ('stats.enterprise_clients', '50'::jsonb),
  ('stats.travelers_thousands', '10'::jsonb),
  ('stats.partners', '150'::jsonb)
) as v(key, value) on v.key = sd.key
on conflict (setting_definition_id, scope_level, scope_resource_id) do nothing;
