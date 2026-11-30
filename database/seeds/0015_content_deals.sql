-- 0015_content_deals.sql
-- GENERATED from lib/deals/deal-seed.ts by lib/deals/deal-seed-sql.ts.
-- Do not edit by hand: edit the TS file and regenerate.
--
-- 1. The "Ưu đãi" category that holds every promotion, with the default
--    settings of the /uu-dai page (editable in Admin → Ưu đãi).
-- 2. SAMPLE promotions loaded as DRAFT: they are templates for staff and
--    never appear on the site until someone edits and publishes them.
--
-- Requires migrations 0020, 0021, 0023 and seeds/0012.
-- Idempotent: an existing category keeps its edited settings, and a sample
-- whose slug already exists is left untouched.

insert into content_categories (website_id, locale, slug, name, description, position, landing)
select w.id, 'vi', 'uu-dai', 'Ưu đãi', 'Chương trình khuyến mãi của Minh Việt Travel.', 9, '{"heroTitle":"Ưu đãi của Minh Việt Travel","heroHighlight":"săn sớm, đi vui, giá tốt","heroSubtitle":"Chương trình khuyến mãi do chính Minh Việt Travel xây dựng cùng đối tác: combo nghỉ dưỡng, du thuyền, tour đặt sớm và ưu đãi cho doanh nghiệp. Mỗi ưu đãi ghi rõ hạn chót và điều kiện áp dụng.","heroImages":["/images/combo/phu-quoc-sunset.jpg","/images/combo/ha-long-cruise.jpg","/images/combo/gia-dinh.jpg"],"zaloGroupUrl":"https://zalo.me/g/iqjkjm489","zaloGroupName":"Ưu đãi du lịch Minh Việt","zaloGroupPitch":"Vào nhóm Zalo để nhận ưu đãi sớm hơn website, mã giảm giá riêng cho thành viên và suất giờ chót.","hotline":"0934 368 132"}'::jsonb
from websites w
where lower(w.domain) = 'minhviettravel.com'
on conflict (website_id, locale, lower(slug)) where deleted_at is null
do update set landing = coalesce(content_categories.landing, excluded.landing);

with src (slug, title, excerpt, body, search_text, cover_image_path, is_featured, reading_minutes, deal) as (
  values
  ('mau-combo-tet-phu-quoc',
    'Combo Tết Phú Quốc: ở 3 đêm, tặng thêm trải nghiệm hoàng hôn',
    'Mẫu ưu đãi combo Tết: vé máy bay, khách sạn và quà tặng kèm cho gia đình. Thay bằng chương trình thật trong Admin.',
    '[{"type":"paragraph","text":"Đây là bài ưu đãi mẫu, giúp đội ngũ hình dung cách trình bày một combo Tết. Hãy thay ảnh, tiêu đề, quà tặng và điều kiện bằng chương trình thật trước khi đăng."},{"type":"heading","level":2,"text":"Combo gồm những gì"},{"type":"list","ordered":false,"items":["Vé máy bay khứ hồi","Khách sạn 3 đêm có bữa sáng","Xe đưa đón sân bay"]},{"type":"callout","tone":"tip","text":"Nhắn Zalo hoặc gọi 0934 368 132, báo tên ưu đãi để chuyên viên giữ chỗ và gửi báo giá chi tiết."}]'::jsonb,
    'combo tet phu quoc: o 3 dem, tang them trai nghiem hoang hon mau uu dai combo tet: ve may bay, khach san va qua tang kem cho gia dinh. thay bang chuong trinh that trong admin. day la bai uu dai mau, giup doi ngu hinh dung cach trinh bay mot combo tet. hay thay anh, tieu de, qua tang va dieu kien bang chuong trinh that truoc khi dang. combo gom nhung gi ve may bay khu hoi khach san 3 dem co bua sang xe dua don san bay nhan zalo hoac goi 0934 368 132, bao ten uu dai de chuyen vien giu cho va gui bao gia chi tiet.',
    '/images/combo/phu-quoc-sunset.jpg',
    true,
    1,
    '{"group":"combo-le-tet","badge":"Tặng 1 đêm","tone":"red","endsAt":"2027-01-15T16:59:00.000Z","travelPeriod":"Khởi hành dịp Tết Nguyên đán 2027","priceNote":"Báo giá theo ngày bay và số khách","highlights":["Vé máy bay khứ hồi từ Hải Phòng hoặc Hà Nội","Khách sạn gần biển, có bữa sáng","Quà tặng: một trải nghiệm hoàng hôn cho cả nhóm"],"conditions":["Áp dụng cho nhóm từ 2 khách","Đặt cọc để giữ chỗ trước hạn chót","Không cộng dồn với chương trình khác"],"ctaLabel":"Giữ chỗ Tết ngay","isSample":true}'::jsonb),
  ('mau-du-thuyen-lan-ha-nhom-ban',
    'Du thuyền vịnh Lan Hạ 2 ngày 1 đêm: ưu đãi cho nhóm bạn',
    'Mẫu ưu đãi du thuyền cho nhóm từ 4 khách, kèm quà tặng trên tàu. Thay bằng chương trình thật trong Admin.',
    '[{"type":"paragraph","text":"Bài mẫu cho nhóm ưu đãi Du thuyền. Ghi rõ tên tàu, hạng cabin và quà tặng thật khi đăng."},{"type":"callout","tone":"tip","text":"Nhắn Zalo hoặc gọi 0934 368 132, báo tên ưu đãi để chuyên viên giữ chỗ và gửi báo giá chi tiết."}]'::jsonb,
    'du thuyen vinh lan ha 2 ngay 1 dem: uu dai cho nhom ban mau uu dai du thuyen cho nhom tu 4 khach, kem qua tang tren tau. thay bang chuong trinh that trong admin. bai mau cho nhom uu dai du thuyen. ghi ro ten tau, hang cabin va qua tang that khi dang. nhan zalo hoac goi 0934 368 132, bao ten uu dai de chuyen vien giu cho va gui bao gia chi tiet.',
    '/images/combo/ha-long-cruise.jpg',
    false,
    1,
    '{"group":"du-thuyen","badge":"Nhóm 4+ ưu đãi","tone":"teal","endsAt":"2026-12-20T16:59:00.000Z","travelPeriod":"Khởi hành tháng 12/2026","priceNote":"Báo giá theo hạng cabin","slotsNote":"Số cabin có hạn","highlights":["Cabin nhìn ra vịnh","Chèo kayak, ngắm hoàng hôn trên boong","Quà tặng chào mừng cho nhóm"],"conditions":["Nhóm từ 4 khách trở lên","Áp dụng ngày thường, không áp dụng lễ Tết"],"isSample":true}'::jsonb),
  ('mau-dat-som-han-quoc-mua-hoa',
    'Đặt sớm tour Hàn Quốc mùa hoa anh đào 2027',
    'Mẫu ưu đãi đặt sớm: giữ chỗ trước để có giá tốt và lịch khởi hành đẹp. Thay bằng chương trình thật trong Admin.',
    '[{"type":"paragraph","text":"Bài mẫu cho nhóm ưu đãi Đặt sớm. Thay bằng tour thật, ngày khởi hành và mức ưu đãi thật."},{"type":"callout","tone":"tip","text":"Nhắn Zalo hoặc gọi 0934 368 132, báo tên ưu đãi để chuyên viên giữ chỗ và gửi báo giá chi tiết."}]'::jsonb,
    'dat som tour han quoc mua hoa anh dao 2027 mau uu dai dat som: giu cho truoc de co gia tot va lich khoi hanh dep. thay bang chuong trinh that trong admin. bai mau cho nhom uu dai dat som. thay bang tour that, ngay khoi hanh va muc uu dai that. nhan zalo hoac goi 0934 368 132, bao ten uu dai de chuyen vien giu cho va gui bao gia chi tiet.',
    '/tour-korea.webp',
    false,
    1,
    '{"group":"early-bird","badge":"Giá đặt sớm","tone":"blue","endsAt":"2027-01-31T16:59:00.000Z","travelPeriod":"Khởi hành cuối tháng 3 đến đầu tháng 4/2027","priceNote":"Báo giá theo lịch khởi hành","highlights":["Hỗ trợ hồ sơ visa","Lịch trình ngắm hoa ở Seoul và Gyeongju"],"conditions":["Đặt cọc trước hạn chót","Giá đặt sớm áp dụng cho số chỗ có hạn"],"isSample":true}'::jsonb),
  ('mau-team-building-doanh-nghiep-cat-ba',
    'Team building Cát Bà cho doanh nghiệp: tặng gala dinner',
    'Mẫu ưu đãi cho đoàn doanh nghiệp: chương trình team building trọn gói, quà tặng gala. Thay bằng chương trình thật trong Admin.',
    '[{"type":"paragraph","text":"Bài mẫu cho nhóm Doanh nghiệp và MICE. Ghi rõ quy mô đoàn, quà tặng và điều kiện hợp đồng thật."},{"type":"callout","tone":"tip","text":"Nhắn Zalo hoặc gọi 0934 368 132, báo tên ưu đãi để chuyên viên giữ chỗ và gửi báo giá chi tiết."}]'::jsonb,
    'team building cat ba cho doanh nghiep: tang gala dinner mau uu dai cho doan doanh nghiep: chuong trinh team building tron goi, qua tang gala. thay bang chuong trinh that trong admin. bai mau cho nhom doanh nghiep va mice. ghi ro quy mo doan, qua tang va dieu kien hop dong that. nhan zalo hoac goi 0934 368 132, bao ten uu dai de chuyen vien giu cho va gui bao gia chi tiet.',
    '/images/ho-so-nang-luc/doanh-nghiep-1.webp',
    false,
    1,
    '{"group":"doanh-nghiep-mice","badge":"Tặng gala dinner","tone":"gold","endsAt":"2027-03-31T16:59:00.000Z","travelPeriod":"Tổ chức từ tháng 3 đến tháng 6/2027","priceNote":"Báo giá theo quy mô đoàn","highlights":["Kịch bản team building theo mục tiêu doanh nghiệp","MC, âm thanh ánh sáng cho gala","Xuất hóa đơn VAT"],"conditions":["Đoàn từ 50 khách","Ký hợp đồng trước hạn chót"],"ctaLabel":"Nhận đề xuất cho đoàn","isSample":true}'::jsonb),
  ('mau-gio-chot-da-nang-cuoi-tuan',
    'Giờ chót: Đà Nẵng cuối tuần, còn vài suất',
    'Mẫu ưu đãi giờ chót cho chuyến khởi hành gần. Thay bằng chương trình thật trong Admin.',
    '[{"type":"paragraph","text":"Bài mẫu cho nhóm Giờ chót. Chỉ ghi số suất còn lại khi đúng thực tế."},{"type":"callout","tone":"tip","text":"Nhắn Zalo hoặc gọi 0934 368 132, báo tên ưu đãi để chuyên viên giữ chỗ và gửi báo giá chi tiết."}]'::jsonb,
    'gio chot: da nang cuoi tuan, con vai suat mau uu dai gio chot cho chuyen khoi hanh gan. thay bang chuong trinh that trong admin. bai mau cho nhom gio chot. chi ghi so suat con lai khi dung thuc te. nhan zalo hoac goi 0934 368 132, bao ten uu dai de chuyen vien giu cho va gui bao gia chi tiet.',
    '/images/combo/da-nang-dragon-bridge.jpg',
    false,
    1,
    '{"group":"last-minute","badge":"Giờ chót","tone":"orange","endsAt":"2026-12-07T16:59:00.000Z","travelPeriod":"Khởi hành cuối tuần gần nhất","slotsNote":"Còn ít suất","highlights":["Vé máy bay và khách sạn trung tâm","Xác nhận nhanh qua Zalo"],"conditions":["Không hoàn, không đổi ngày","Áp dụng đến khi hết suất"],"isSample":true}'::jsonb),
  ('mau-ma-rieng-nhom-zalo',
    'Mã ưu đãi riêng cho thành viên nhóm Zalo',
    'Mẫu ưu đãi chỉ dành cho thành viên nhóm Zalo "Ưu đãi du lịch Minh Việt". Thay bằng chương trình thật trong Admin.',
    '[{"type":"paragraph","text":"Bài mẫu cho nhóm ưu đãi Riêng nhóm Zalo. Mã ở đây chỉ là ví dụ, hãy đổi thành mã thật."},{"type":"callout","tone":"tip","text":"Nhắn Zalo hoặc gọi 0934 368 132, báo tên ưu đãi để chuyên viên giữ chỗ và gửi báo giá chi tiết."}]'::jsonb,
    'ma uu dai rieng cho thanh vien nhom zalo mau uu dai chi danh cho thanh vien nhom zalo "uu dai du lich minh viet". thay bang chuong trinh that trong admin. bai mau cho nhom uu dai rieng nhom zalo. ma o day chi la vi du, hay doi thanh ma that. nhan zalo hoac goi 0934 368 132, bao ten uu dai de chuyen vien giu cho va gui bao gia chi tiet.',
    '/images/ho-so-nang-luc/khach-hang-1.webp',
    false,
    1,
    '{"group":"nhom-zalo","badge":"Mã thành viên","tone":"blue","startsAt":"2026-12-14T17:00:00.000Z","endsAt":"2027-02-15T16:59:00.000Z","code":"MVZALO","highlights":["Mã ưu đãi gửi trong nhóm Zalo","Thành viên được báo suất giờ chót trước"],"conditions":["Là thành viên nhóm Zalo khi đặt","Mỗi khách dùng mã một lần"],"ctaLabel":"Vào nhóm Zalo","isSample":true}'::jsonb),
  ('mau-he-nha-trang-gia-dinh',
    'Hè Nha Trang cho gia đình',
    'Mẫu ưu đãi đã hết hạn, để xem mục "Đã kết thúc" hiển thị thế nào.',
    '[{"type":"paragraph","text":"Bài mẫu đã hết hạn. Ưu đãi hết hạn tự chuyển sang mục \"Đã kết thúc\", không cần gỡ bài."}]'::jsonb,
    'he nha trang cho gia dinh mau uu dai da het han, de xem muc "da ket thuc" hien thi the nao. bai mau da het han. uu dai het han tu chuyen sang muc "da ket thuc", khong can go bai.',
    '/images/combo/nha-trang-boat.jpg',
    false,
    1,
    '{"group":"combo-le-tet","badge":"Trẻ em ưu đãi","tone":"orange","endsAt":"2026-08-31T16:59:00.000Z","travelPeriod":"Hè 2026","highlights":["Combo khách sạn và vé máy bay cho gia đình"],"conditions":["Áp dụng trẻ em dưới 12 tuổi đi cùng bố mẹ"],"isSample":true}'::jsonb)
),
site as (
  select id from websites where lower(domain) = 'minhviettravel.com'
),
author as (
  select id from content_authors where lower(slug) = 'ban-bien-tap'
)
insert into content_articles (
  website_id, locale, slug, primary_category_id, author_id, status, title, excerpt, body, search_text,
  cover_image_path, schema_type, is_featured, reading_minutes, deal
)
select site.id, 'vi', src.slug, c.id, (select id from author), 'DRAFT', src.title, src.excerpt, src.body, src.search_text,
  src.cover_image_path, 'Article', src.is_featured, src.reading_minutes, src.deal
from src
cross join site
join content_categories c on c.website_id = site.id and c.locale = 'vi' and lower(c.slug) = 'uu-dai' and c.deleted_at is null
on conflict (website_id, locale, lower(slug)) where deleted_at is null do nothing;
