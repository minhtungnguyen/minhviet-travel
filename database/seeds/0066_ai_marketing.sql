-- 0066_ai_marketing.sql
-- Permissions + first sources and topics for AI Hub → Trợ lý truyền thông.
-- Requires migrations/0056_ai_marketing.sql and policies/0037_ai_marketing_policies.sql.
--
-- Owner decisions 20/12/2026 (Gate A §8):
--   - may press "Soạn bằng AI": SUPER_ADMIN, CEO, MARKETING, CONTENT_WRITER, CONTENT_EDITOR;
--   - drafts are approved through the existing Tin tức / Chia sẻ MXH flow;
--   - sources and topics: the draft list in NGUON-VA-CHU-DE-DE-XUAT.md
--     (owner may edit them in Admin; this seed never overwrites an edit).
-- Roles that do not exist yet are skipped. Websites that do not exist are skipped.
-- Safe to re-run.
--
-- Rollback:
--   delete from role_permissions where permission_id in (select id from permissions where key in ('ai_marketing.run', 'ai_marketing.manage'));
--   delete from permissions where key in ('ai_marketing.run', 'ai_marketing.manage');
--   delete from ai_marketing_topics; delete from ai_marketing_sources;  -- only if nothing was edited by hand

insert into permissions (key, module, action, description) values
  ('ai_marketing.run', 'ai_marketing', 'run', 'Bấm "Soạn bằng AI" để AI viết bài nháp (web + mạng xã hội) từ dữ liệu đã duyệt hoặc tin theo chủ đề; tốn phí API'),
  ('ai_marketing.manage', 'ai_marketing', 'manage', 'Sửa danh sách nguồn tin AI được tìm và các chủ đề truyền thông; chạy lại lần AI bị lỗi của người khác')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'CEO', 'MARKETING', 'CONTENT_WRITER', 'CONTENT_EDITOR')
  and p.key = 'ai_marketing.run'
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'CEO', 'MARKETING')
  and p.key = 'ai_marketing.manage'
on conflict do nothing;

-- Sources (main website only). tier 'official' = may be used for numbers.
insert into ai_marketing_sources (website_id, domain, name, tier)
select w.id, s.domain, s.name, s.tier
from websites w
cross join (values
  ('vietnamtourism.gov.vn', 'Cục Du lịch Quốc gia Việt Nam', 'official'),
  ('baochinhphu.vn', 'Báo Chính phủ', 'official'),
  ('haiphong.gov.vn', 'Cổng thông tin điện tử Hải Phòng', 'official'),
  ('vietnamairlines.com', 'Vietnam Airlines', 'official'),
  ('vietjetair.com', 'Vietjet Air', 'official'),
  ('bambooairways.com', 'Bamboo Airways', 'official'),
  ('japan.travel', 'Cục Du lịch Nhật Bản (JNTO)', 'official'),
  ('visitkorea.or.kr', 'Tổ chức Du lịch Hàn Quốc', 'official'),
  ('discoverhongkong.com', 'Du lịch Hồng Kông', 'official'),
  ('tourismthailand.org', 'Du lịch Thái Lan', 'official'),
  ('visitsingapore.com', 'Du lịch Singapore', 'official'),
  ('vietnam.travel', 'Du lịch Việt Nam (trang quảng bá chính thức)', 'official'),
  ('visaforchina.cn', 'Trung tâm dịch vụ thị thực Trung Quốc', 'official'),
  ('travelchina.org.cn', 'Du lịch Trung Quốc (trang chính thức)', 'official'),
  ('tourism.gov.in', 'Bộ Du lịch Ấn Độ (hành hương Phật tích)', 'official'),
  ('baohaiphong.vn', 'Báo Hải Phòng', 'official'),
  ('vinpearl.com', 'Vinpearl (khách sạn, resort, chỉ tin về sản phẩm của họ)', 'official'),
  ('vinwonders.com', 'VinWonders (khu vui chơi, chỉ tin về sản phẩm của họ)', 'official'),
  ('sunparadiseland.com', 'Sun Paradise Land (chỉ tin về sản phẩm của họ)', 'official'),
  ('vnexpress.net', 'VnExpress', 'news'),
  ('tuoitre.vn', 'Tuổi Trẻ', 'news'),
  ('thanhnien.vn', 'Thanh Niên', 'news'),
  ('dantri.com.vn', 'Dân trí', 'news'),
  ('vneconomy.vn', 'VnEconomy (tin doanh nghiệp, sản phẩm du lịch mới)', 'news')
) as s(domain, name, tier)
where w.id = '00000000-0000-4000-8000-000000000003'
on conflict (website_id, domain) do nothing;

-- Topics (owner 21/12: 3 bài nháp mỗi ngày = 21 bài/tuần in total).
-- Only when the website has none yet (never re-adds a topic the owner deleted).
insert into ai_marketing_topics (website_id, title, brief, product_area, link_path, posts_per_week, channels, sort_order)
select w.id, t.title, t.brief, t.product_area, t.link_path, t.per_week, t.channels, t.sort_order
from websites w
cross join (values
  (1, 'Chính sách visa, nhập cảnh mới', 'Thay đổi về visa, miễn thị thực, thủ tục nhập cảnh của Hàn Quốc, Nhật Bản, Trung Quốc và châu Âu. Ngày áp dụng và điều kiện chỉ lấy từ nguồn chính thức.', 'visa', '/visa', 2::smallint, array['web', 'facebook', 'zalo']),
  (2, 'Đường bay mới, khuyến mãi hãng bay', 'Đường bay mới hoặc tăng chuyến từ Hải Phòng, Hà Nội; chương trình khuyến mãi của hãng bay. Giá vé chỉ ghi khi hãng công bố.', 'flight', '/ve-may-bay', 2::smallint, array['web', 'facebook', 'zalo']),
  (3, 'Lễ hội, mùa đẹp ở điểm đến có tour', 'Lễ hội và mùa đẹp sắp tới ở các điểm đến Minh Việt đang có tour ghép; nối sang tour thật đang mở bán.', 'group_tour', '/tour-ghep-quoc-te', 4::smallint, array['web', 'facebook', 'zalo', 'tiktok']),
  (4, 'Tin du lịch Hải Phòng, Cát Bà, Hạ Long', 'Sự kiện, điểm mới, mùa du lịch ở Hải Phòng, Cát Bà, Hạ Long; nối sang khách sạn, du thuyền Minh Việt giới thiệu.', 'hai_phong', null, 3::smallint, array['web', 'facebook', 'zalo', 'google_business']),
  (5, 'Xu hướng MICE, team building doanh nghiệp', 'Xu hướng tổ chức hội nghị, du lịch khen thưởng, team building cho doanh nghiệp; nối sang dịch vụ tour đoàn của Minh Việt (20 – 300 khách mỗi đoàn).', 'mice', '/mice', 1::smallint, array['web', 'facebook']),
  (6, 'Khu vui chơi mở mới, sự kiện', 'Khu vui chơi mới mở hoặc sự kiện lớn ở các khu vui chơi; đặt vé qua vevuichoi.vn.', 'ticket', '/ve-vui-choi', 1::smallint, array['web', 'facebook', 'tiktok']),
  (7, 'Thị trường tour Trung Quốc', 'Điểm đến, mùa đẹp, chính sách thị thực và cửa khẩu cho khách Việt đi Trung Quốc; nối sang tour ghép Trung Quốc đang mở bán.', 'group_tour', '/tour-ghep-quoc-te', 3::smallint, array['web', 'facebook', 'zalo']),
  (8, 'Tour hành hương', 'Lễ hội, mùa hành hương trong nước (đầu xuân) và Phật tích Ấn Độ, Nepal; viết trang trọng, đúng tên địa danh và nghi lễ.', 'group_tour', null, 1::smallint, array['web', 'facebook', 'zalo']),
  (9, 'Điểm đến mới, thị trường mới', 'Điểm đến hoặc thị trường mới đang được khách Việt quan tâm; chỉ viết khi có nguồn chính thức xác nhận.', 'general', null, 1::smallint, array['web', 'facebook']),
  (10, 'Khách sạn, resort mới khai trương', 'Khách sạn, resort mới mở hoặc mới nâng cấp ở các điểm đến Minh Việt bán; thông tin lấy từ trang chính thức của khách sạn.', 'hotel', null, 2::smallint, array['web', 'facebook', 'google_business']),
  (11, 'Sản phẩm du lịch mới trên thị trường', 'Sản phẩm, dịch vụ du lịch mới (du thuyền, tuyến bay, combo, loại hình trải nghiệm) đáng giới thiệu cho khách; không nêu tên đối thủ cạnh tranh.', 'general', null, 1::smallint, array['web', 'facebook'])
) as t(sort_order, title, brief, product_area, link_path, per_week, channels)
where w.id = '00000000-0000-4000-8000-000000000003'
  and not exists (select 1 from ai_marketing_topics x where x.website_id = w.id);
