-- 0018_contact_dock_nap_settings.sql
-- Purpose (Đợt 1): new Admin → Cài đặt fields for the floating contact
-- buttons and the TravelAgency schema, plus the confirmed NAP update.
-- Read by lib/site-info (SITE_INFO_KEYS). Apply after 0016.
--
-- Safe to re-run:
-- * definitions: new keys inserted; existing keys only get label/visibility refreshed.
-- * values: inserted only where none exists, never overwriting a value
--   saved in Admin. The NAP update (legal name, address with "Phòng 304"
--   and "Phường Gia Viên, TP. Hải Phòng") only replaces the exact values
--   0016 wrote, so anything edited in Admin since then is kept.
-- No "Quận Ngô Quyền": Hải Phòng has had no district level since 07/2025.

insert into setting_definitions (key, namespace, value_type, default_value, description, is_secret, visibility) values
  ('company.messenger_url', 'company', 'STRING', '""'::jsonb, 'Link Messenger của Fanpage, dạng https://m.me/<tên-trang>. Để trống để ẩn nút Messenger.', false, 'PUBLIC'),
  ('company.social_tiktok', 'company', 'STRING', '""'::jsonb, 'Link kênh TikTok (dữ liệu SEO). Để trống để ẩn.', false, 'PUBLIC'),
  ('company.geo_coordinates', 'company', 'STRING', '""'::jsonb, 'Tọa độ văn phòng: trên Google Maps bấm chuột phải vào tòa nhà, bấm vào dòng số đầu tiên để chép, rồi dán vào đây. Ví dụ: 20.8461, 106.6880', false, 'PUBLIC'),
  ('company.area_served', 'company', 'STRING', '""'::jsonb, 'Khu vực phục vụ (dữ liệu SEO), cách nhau bằng dấu phẩy.', false, 'PUBLIC')
on conflict (key) do update set description = excluded.description, visibility = excluded.visibility;

-- Google Business Profile link already exists (0011, PUBLIC); refresh its label to say where it is used.
update setting_definitions
set description = 'Link Google Business Profile (hồ sơ Google Maps của công ty), dùng cho dữ liệu SEO.'
where key = 'google.business_profile_url';

-- NAP confirmed by Minh Việt on 2026-11-29, replacing what 0016 wrote.
update setting_values sv
set value = v.value
from setting_definitions sd,
  (values
    ('company.legal_name', '"Công ty Cổ phần Thương mại & Dịch vụ Du lịch Minh Việt"'::jsonb,
      '"Công ty Cổ phần Thương mại và Dịch vụ Du lịch Minh Việt (Minh Việt Travel)"'::jsonb),
    ('company.address', '"Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Gia Viên, Hải Phòng"'::jsonb,
      '"Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên, TP. Hải Phòng"'::jsonb),
    ('company.street_address', '"Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Gia Viên"'::jsonb,
      '"Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên"'::jsonb)
  ) as v(key, previous, value)
where sd.key = v.key
  and sv.setting_definition_id = sd.id
  and sv.scope_level = 'ORGANIZATION'
  and sv.scope_resource_id = '00000000-0000-4000-8000-000000000001'
  and sv.value = v.previous;

insert into setting_values (setting_definition_id, scope_level, scope_resource_id, value)
select sd.id, 'ORGANIZATION', '00000000-0000-4000-8000-000000000001', v.value
from setting_definitions sd
join (values
  ('company.messenger_url', '""'::jsonb),
  ('company.social_tiktok', '""'::jsonb),
  ('company.geo_coordinates', '""'::jsonb),
  ('company.area_served', '"Hải Phòng, Duyên hải Bắc Bộ, Việt Nam"'::jsonb)
) as v(key, value) on v.key = sd.key
on conflict (setting_definition_id, scope_level, scope_resource_id) do nothing;
