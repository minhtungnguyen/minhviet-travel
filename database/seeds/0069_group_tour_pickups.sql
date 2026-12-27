-- 0069_group_tour_pickups.sql
-- Danh mục khu vực / địa điểm đón và điểm đón của các tour ghép đang có, theo
-- bảng rà soát ngày 27/12/2026 (RA-SOAT-DIEM-DON-50-TOUR.xlsx) và trả lời của
-- chủ dự án cùng ngày. Chỗ file nhà cung cấp không ghi thì để trống: web sẽ
-- hiện "Liên hệ Minh Việt Travel".
-- Not seeded on purpose: cu-lao-cham-1-ngay-hoi-an-cu-lao-cham (the programme
-- never says where guests are picked up).
--
-- Safe to re-run: the catalogue is only added to, and a tour that already has
-- pickup points (entered in Admin) is left alone. Tours not in the database
-- are skipped. Needs migrations/0062 and policies/0044.
--
-- Rollback: delete from group_tour_pickups; delete from pickup_places; delete from pickup_areas;
--   (only before staff start entering pickup points by hand)

insert into pickup_areas (website_id, name, slug, position)
select w.id, v.name, v.slug, v.position
from websites w
cross join (values
  ('Hải Phòng', 'hai-phong', 10),
  ('Hà Nội', 'ha-noi', 20),
  ('Hải Dương', 'hai-duong', 30),
  ('Hưng Yên', 'hung-yen', 40),
  ('Hạ Long', 'ha-long', 50),
  ('Móng Cái', 'mong-cai', 60),
  ('Lào Cai', 'lao-cai', 70),
  ('Đà Nẵng', 'da-nang', 80),
  ('Hội An', 'hoi-an', 90),
  ('Quy Nhơn', 'quy-nhon', 100),
  ('Phú Quốc', 'phu-quoc', 110),
  ('TP. Hồ Chí Minh', 'ho-chi-minh', 120),
  ('New York', 'new-york', 130)
) as v(name, slug, position)
where w.id = '00000000-0000-4000-8000-000000000003'
on conflict (website_id, slug) do nothing;

insert into pickup_places (area_id, kind, name, address, is_default)
select a.id, v.kind, v.name, v.address,
  v.is_default and not exists (select 1 from pickup_places d where d.area_id = a.id and d.is_default)
from (values
  ('hai-phong', 'FIXED', 'Viện Y học biển', 'Đối diện AEON MALL Hải Phòng Lê Chân'::text, true),
  ('hai-phong', 'FIXED', 'Nhà hát lớn Hải Phòng', null::text, false),
  ('hai-phong', 'AIRPORT', 'Sân bay Cát Bi', null::text, false),
  ('hai-phong', 'STATION', 'Bến xe Vĩnh Niệm', null::text, false),
  ('ha-noi', 'FIXED', 'Công viên Thống Nhất', null::text, false),
  ('ha-noi', 'FIXED', 'AEON MALL – Big C Long Biên', null::text, false),
  ('ha-noi', 'FIXED', 'Rạp xiếc Trung ương', '67-69 Trần Nhân Tông'::text, false),
  ('ha-noi', 'AIRPORT', 'Sân bay Nội Bài', null::text, false),
  ('mong-cai', 'BORDER', 'Cửa khẩu quốc tế Móng Cái', null::text, true),
  ('lao-cai', 'BORDER', 'Cửa khẩu quốc tế Lào Cai', null::text, true),
  ('da-nang', 'AIRPORT', 'Sân bay Đà Nẵng', null::text, false),
  ('da-nang', 'STATION', 'Ga Đà Nẵng', null::text, false),
  ('da-nang', 'STATION', 'Bến xe Đà Nẵng', null::text, false),
  ('phu-quoc', 'AIRPORT', 'Sân bay Phú Quốc', null::text, false),
  ('phu-quoc', 'STATION', 'Bến tàu Phú Quốc', null::text, false),
  ('new-york', 'AIRPORT', 'Sân bay JFK', null::text, false)
) as v(area_slug, kind, name, address, is_default)
join pickup_areas a on a.slug = v.area_slug and a.website_id = '00000000-0000-4000-8000-000000000003'
on conflict (area_id, lower(btrim(name))) do nothing;

insert into group_tour_pickups (tour_id, position, route_label, area_id, place_id, kind, time_mode, pickup_time, pickup_time_to,
  day_offset, adjust_type, adjust_unit, amount_adult, amount_child, amount_infant, dropoff_note, note)
select t.id, v.position, v.route_label, a.id, p.id, v.kind, v.time_mode, v.pickup_time::time, v.pickup_time_to::time,
  v.day_offset, v.adjust_type, v.adjust_unit, v.amount_adult, v.amount_child, v.amount_infant, v.dropoff_note, v.note
from (values
  -- slug, position, route_label, area, place, kind, time_mode, from, to, day_offset, adjust_type, unit, adult, child, infant, dropoff, note
  ('nhat-ban-mua-hoa-anh-dao-osaka-phu-si-tokyo', 0, null, 'ha-noi', 'Công viên Thống Nhất', 'FIXED', 'EXACT', '20:30', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('quy-chau-4n3d-nam-ninh-le-ba-ha-tu-co-tran-tran-vien-thien-ho-mieu-trai', 0, null, 'hai-phong', 'Nhà hát lớn Hải Phòng', 'FIXED', 'EXACT', '04:30', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('quy-chau-4n3d-nam-ninh-le-ba-ha-tu-co-tran-tran-vien-thien-ho-mieu-trai', 1, null, 'ha-long', null, 'ROUTE', 'CONTACT', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('quy-chau-4n3d-nam-ninh-le-ba-ha-tu-co-tran-tran-vien-thien-ho-mieu-trai', 2, null, 'mong-cai', 'Cửa khẩu quốc tế Móng Cái', 'BORDER', 'CONTACT', null, null, 0, 'DISCOUNT', 'PER_GUEST', 300000::bigint, null::bigint, 0::bigint, null, null),
  ('dai-loan-cao-hung-dai-trung-dai-bac', 0, null, 'ha-noi', null, 'FIXED', 'EXACT', '04:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('sri-lanka-colombo-sigiriya-kandy-nuwara-eliya', 0, null, 'ha-noi', 'Rạp xiếc Trung ương', 'FIXED', 'EXACT', '11:30', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('sri-lanka-colombo-sigiriya-kandy-nuwara-eliya', 1, null, 'ho-chi-minh', null, 'AIRPORT', 'CONTACT', null, null, 0, 'CONTACT', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('han-quoc-seoul-truot-tuyet-lotte-world', 0, null, 'ha-noi', null, 'FIXED', 'EXACT', '13:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('my-dong-tay-new-york-washington-las-vegas-san-francisco', 0, null, 'ha-noi', null, 'FIXED', 'CONTACT', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('my-dong-tay-new-york-washington-las-vegas-san-francisco', 1, null, 'ho-chi-minh', null, 'AIRPORT', 'CONTACT', null, null, 0, 'CONTACT', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('my-dong-tay-new-york-washington-las-vegas-san-francisco', 2, null, 'new-york', 'Sân bay JFK', 'AIRPORT', 'EXACT', '21:00', null, 0, 'CONTACT', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Khách tự túc đến Mỹ, xe đón tại sân bay miễn phí'),
  ('nam-ninh-thai-binh-co-tran-tuong-tu-ho-tran', 0, null, 'hai-phong', 'Sân bay Cát Bi', 'AIRPORT', 'EXACT', '13:05', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('trung-khanh-gau-truc-hong-nhai-dong', 0, null, 'hai-phong', 'Nhà hát lớn Hải Phòng', 'FIXED', 'EXACT', '16:45', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('trung-khanh-gau-truc-hong-nhai-dong', 1, null, 'ha-noi', 'Sân bay Nội Bài', 'AIRPORT', 'EXACT', '19:55', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('quang-chau-tham-quyen-4n3d', 0, null, 'hai-phong', 'Sân bay Cát Bi', 'AIRPORT', 'EXACT', '16:20', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('quang-chau-chu-hai-phat-son-tham-quyen-5n4d', 0, null, 'hai-phong', 'Sân bay Cát Bi', 'AIRPORT', 'EXACT', '16:20', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('hong-kong-quang-chau-tham-quyen-5n4d', 0, null, 'hai-phong', 'Sân bay Cát Bi', 'AIRPORT', 'EXACT', '16:20', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('quang-chau-tham-quyen-4n3d-bay-thang-tu-hai-phong', 0, null, 'hai-phong', 'Sân bay Cát Bi', 'AIRPORT', 'EXACT', '16:20', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('con-minh-4n4d-ha-khau-con-minh-kieu-tu-son', 0, null, 'hai-phong', 'Viện Y học biển', 'FIXED', 'EXACT', '22:00', null, -1, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('con-minh-4n4d-ha-khau-con-minh-kieu-tu-son', 1, null, 'hai-duong', null, 'ROUTE', 'CONTACT', null, null, 0, 'CONTACT', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('con-minh-4n4d-ha-khau-con-minh-kieu-tu-son', 2, null, 'hung-yen', null, 'ROUTE', 'CONTACT', null, null, 0, 'CONTACT', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('con-minh-4n4d-ha-khau-con-minh-kieu-tu-son', 3, null, 'ha-noi', 'AEON MALL – Big C Long Biên', 'FIXED', 'EXACT', '23:30', null, -1, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('con-minh-4n4d-ha-khau-con-minh-kieu-tu-son', 4, null, 'lao-cai', 'Cửa khẩu quốc tế Lào Cai', 'BORDER', 'CONTACT', null, null, 0, 'DISCOUNT', 'PER_GUEST', 400000::bigint, null::bigint, 0::bigint, null, 'Khách tự túc ăn sáng'),
  ('dai-ly-con-minh-4n4d-santorini-yen-tiec-cung-dinh-khong-mua-sam', 0, null, 'hai-phong', 'Viện Y học biển', 'FIXED', 'EXACT', '22:00', null, -1, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('dai-ly-con-minh-4n4d-santorini-yen-tiec-cung-dinh-khong-mua-sam', 1, null, 'hai-duong', null, 'ROUTE', 'CONTACT', null, null, 0, 'CONTACT', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('dai-ly-con-minh-4n4d-santorini-yen-tiec-cung-dinh-khong-mua-sam', 2, null, 'hung-yen', null, 'ROUTE', 'CONTACT', null, null, 0, 'CONTACT', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('dai-ly-con-minh-4n4d-santorini-yen-tiec-cung-dinh-khong-mua-sam', 3, null, 'ha-noi', null, 'FIXED', 'CONTACT', null, null, -1, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('dai-ly-con-minh-4n4d-santorini-yen-tiec-cung-dinh-khong-mua-sam', 4, null, 'lao-cai', 'Cửa khẩu quốc tế Lào Cai', 'BORDER', 'CONTACT', null, null, 0, 'DISCOUNT', 'PER_GUEST', 400000::bigint, null::bigint, 0::bigint, null, null),
  ('hong-ha-van-nam-3n3d-binh-bien-kien-thuy-mong-tu-khai-vien', 0, null, 'hai-phong', 'Viện Y học biển', 'FIXED', 'EXACT', '22:00', null, -1, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('hong-ha-van-nam-3n3d-binh-bien-kien-thuy-mong-tu-khai-vien', 1, null, 'hai-duong', null, 'ROUTE', 'CONTACT', null, null, 0, 'CONTACT', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('hong-ha-van-nam-3n3d-binh-bien-kien-thuy-mong-tu-khai-vien', 2, null, 'hung-yen', null, 'ROUTE', 'CONTACT', null, null, 0, 'CONTACT', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('hong-ha-van-nam-3n3d-binh-bien-kien-thuy-mong-tu-khai-vien', 3, null, 'ha-noi', 'AEON MALL – Big C Long Biên', 'FIXED', 'EXACT', '23:30', null, -1, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('hong-ha-van-nam-3n3d-binh-bien-kien-thuy-mong-tu-khai-vien', 4, null, 'lao-cai', 'Cửa khẩu quốc tế Lào Cai', 'BORDER', 'CONTACT', null, null, 0, 'DISCOUNT', 'PER_GUEST', 300000::bigint, null::bigint, 0::bigint, null, null),
  ('dong-hung-truc-son-co-tran-2n1d', 0, null, 'hai-phong', 'Viện Y học biển', 'FIXED', 'EXACT', '07:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('dong-hung-truc-son-co-tran-2n1d', 1, null, 'ha-long', null, 'ROUTE', 'CONTACT', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('dong-hung-truc-son-co-tran-2n1d', 2, null, 'mong-cai', 'Cửa khẩu quốc tế Móng Cái', 'BORDER', 'CONTACT', null, null, 0, 'DISCOUNT', 'PER_GUEST', 300000::bigint, null::bigint, 0::bigint, null, null),
  ('dubai-abu-dhabi-6n5d-bay-thang-emirates', 0, null, 'ha-noi', null, 'FIXED', 'EXACT', '21:30', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('hong-kong-4n3d-du-xuan-dinh-mui-2027', 0, null, 'ha-noi', null, 'FIXED', 'EXACT', '07:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('malaysia-singapore-5n4d-kuala-lumpur-putrajaya-malacca-singapore', 0, null, 'ha-noi', null, 'FIXED', 'EXACT', '10:40', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('trung-khanh-6n5d-cuu-trai-cau-truot-tuyet-gia-co-son-do-giang-yen', 0, null, 'ha-noi', 'Sân bay Nội Bài', 'AIRPORT', 'EXACT', '06:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Tầng 3 nhà ga T2. Giá không gồm xe đón tiễn sân bay'),
  ('sapa-moana-fansipan-ban-cat-cat-3n3d', 0, null, 'hai-phong', 'Bến xe Vĩnh Niệm', 'STATION', 'EXACT', '21:15', null, -1, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Xe chạy 21:30'),
  ('hai-phong-sapa-ban-cat-cat-fansipan-2n2d', 0, null, 'hai-phong', 'Bến xe Vĩnh Niệm', 'STATION', 'EXACT', '21:00', null, -1, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('ha-giang-dong-van-lo-lo-chai-song-nho-que-2n3d', 0, null, 'hai-phong', 'Bến xe Vĩnh Niệm', 'STATION', 'EXACT', '18:00', null, -1, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Xe chạy 18:30'),
  ('ha-giang-dong-van-lo-lo-chai-song-nho-que-2n3d', 1, null, 'hai-duong', null, 'ROUTE', 'CONTACT', null, null, 0, 'CONTACT', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('hai-phong-ha-giang-mua-hoa-tam-giac-mach-3n2d', 0, null, 'hai-phong', 'Viện Y học biển', 'FIXED', 'EXACT', '04:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('cao-bang-thac-ban-gioc-pac-bo-ho-ba-be-3n2d', 0, null, 'hai-phong', 'Nhà hát lớn Hải Phòng', 'FIXED', 'EXACT', '04:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('cao-bang-thac-ban-gioc-pac-bo-ho-ba-be-3n2d', 1, null, 'hai-phong', 'Viện Y học biển', 'FIXED', 'EXACT', '04:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('cao-bang-thac-ban-gioc-pac-bo-ho-ba-be-3n2d', 2, null, 'ha-noi', 'Sân bay Nội Bài', 'AIRPORT', 'TICKET', null, null, 0, 'SURCHARGE', 'PER_GROUP', 200000::bigint, null::bigint, null::bigint, 'Một điểm tại Nhà hát lớn Hà Nội hoặc lân cận', 'Báo trước khi đặt tour'),
  ('bai-dinh-trang-an-hoa-lu-thung-nham-2n1d', 0, 'Xe từ Hải Phòng', 'hai-phong', null, 'FIXED', 'CONTACT', null, null, 0, 'SURCHARGE', 'PER_GUEST', 240000::bigint, 168000::bigint, null::bigint, null, 'Mức phụ thu áp dụng đợt khởi hành 01/01/2027'),
  ('bai-dinh-trang-an-hoa-lu-thung-nham-2n1d', 1, 'Xe từ Hà Nội', 'ha-noi', null, 'FIXED', 'APPROX', '05:00', '06:30', 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('quy-nhon-1-ngay-ky-co-eo-gio-bang-cano', 0, null, 'quy-nhon', null, 'CUSTOM', 'APPROX', '07:30', '08:00', 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Đón tận nơi trong trung tâm Quy Nhơn'),
  ('phu-yen-1-ngay-hoa-vang-co-xanh', 0, null, 'quy-nhon', null, 'CUSTOM', 'APPROX', '07:30', '08:00', 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Đón tận nơi trong trung tâm Quy Nhơn'),
  ('phu-quoc-land-tour-ghep-3n2d', 0, null, 'phu-quoc', 'Sân bay Phú Quốc', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('phu-quoc-land-tour-ghep-3n2d', 1, null, 'phu-quoc', 'Bến tàu Phú Quốc', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('phu-quoc-land-tour-ghep-4n3d', 0, null, 'phu-quoc', 'Sân bay Phú Quốc', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('phu-quoc-land-tour-ghep-4n3d', 1, null, 'phu-quoc', 'Bến tàu Phú Quốc', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('da-nang-ba-na-hills-1-ngay', 0, null, 'da-nang', null, 'HOTEL', 'EXACT', '08:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Khách sạn trong trung tâm Đà Nẵng'),
  ('da-nang-ba-na-hills-1-ngay', 1, null, 'da-nang', null, 'FIXED', 'EXACT', '08:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('da-nang-hoi-an-chieu-toi', 0, null, 'da-nang', null, 'HOTEL', 'EXACT', '14:30', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Khách sạn trong trung tâm Đà Nẵng'),
  ('da-nang-hoi-an-chieu-toi', 1, null, 'da-nang', null, 'FIXED', 'EXACT', '14:30', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('cong-vien-suoi-khoang-nong-nui-than-tai-1-ngay', 0, null, 'da-nang', null, 'HOTEL', 'EXACT', '08:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Khách sạn trong trung tâm Đà Nẵng'),
  ('cong-vien-suoi-khoang-nong-nui-than-tai-1-ngay', 1, null, 'da-nang', null, 'FIXED', 'EXACT', '08:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('rung-dua-bay-mau-hoi-an-1-ngay', 0, null, 'da-nang', null, 'HOTEL', 'EXACT', '08:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Khách sạn trong trung tâm Đà Nẵng'),
  ('rung-dua-bay-mau-hoi-an-1-ngay', 1, null, 'da-nang', null, 'FIXED', 'EXACT', '08:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('da-nang-city-tour-1-ngay', 0, null, 'da-nang', null, 'HOTEL', 'EXACT', '09:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Khách sạn trong trung tâm Đà Nẵng'),
  ('da-nang-city-tour-1-ngay', 1, null, 'da-nang', null, 'FIXED', 'EXACT', '09:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('da-nang-kinh-thanh-hue-1-ngay', 0, null, 'da-nang', null, 'FIXED', 'EXACT', '07:30', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Gói đi xe qua hầm Hải Vân'),
  ('da-nang-kinh-thanh-hue-1-ngay', 1, null, 'da-nang', null, 'HOTEL', 'EXACT', '06:30', null, 0, 'CONTACT', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, 'Gói đi tàu hỏa qua đèo Hải Vân, giá xem bảng giá của tour'),
  ('cu-lao-cham-1-ngay-lan-ngam-san-ho', 0, null, 'da-nang', null, 'FIXED', 'EXACT', '08:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('cu-lao-cham-1-ngay-lan-ngam-san-ho', 1, null, 'hoi-an', null, 'FIXED', 'EXACT', '08:00', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('cu-lao-cham-1-ngay-lan-ngam-san-ho', 2, null, 'hoi-an', null, 'STATION', 'EXACT', '09:00', null, 0, 'DISCOUNT', 'PER_GUEST', 70000::bigint, 56000::bigint, 35000::bigint, null, 'Khách tự đến cảng'),
  ('da-nang-hue-phong-nha-2n1d', 0, null, 'da-nang', null, 'FIXED', 'EXACT', '07:30', null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-3n2d', 0, null, 'da-nang', 'Sân bay Đà Nẵng', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-3n2d', 1, null, 'da-nang', 'Ga Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-3n2d', 2, null, 'da-nang', 'Bến xe Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-cu-lao-cham-3n2d', 0, null, 'da-nang', 'Sân bay Đà Nẵng', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-cu-lao-cham-3n2d', 1, null, 'da-nang', 'Ga Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-cu-lao-cham-3n2d', 2, null, 'da-nang', 'Bến xe Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-kinh-thanh-hue-3n2d', 0, null, 'da-nang', 'Sân bay Đà Nẵng', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-kinh-thanh-hue-3n2d', 1, null, 'da-nang', 'Ga Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-kinh-thanh-hue-3n2d', 2, null, 'da-nang', 'Bến xe Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-cu-lao-cham-3n2d', 0, null, 'da-nang', 'Sân bay Đà Nẵng', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-cu-lao-cham-3n2d', 1, null, 'da-nang', 'Ga Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-cu-lao-cham-3n2d', 2, null, 'da-nang', 'Bến xe Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-hue-3n2d', 0, null, 'da-nang', 'Sân bay Đà Nẵng', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-hue-3n2d', 1, null, 'da-nang', 'Ga Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-hue-3n2d', 2, null, 'da-nang', 'Bến xe Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-rung-dua-bay-mau-4n3d', 0, null, 'da-nang', 'Sân bay Đà Nẵng', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-rung-dua-bay-mau-4n3d', 1, null, 'da-nang', 'Ga Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-rung-dua-bay-mau-4n3d', 2, null, 'da-nang', 'Bến xe Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-cu-lao-cham-4n3d', 0, null, 'da-nang', 'Sân bay Đà Nẵng', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-cu-lao-cham-4n3d', 1, null, 'da-nang', 'Ga Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-cu-lao-cham-4n3d', 2, null, 'da-nang', 'Bến xe Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-hue-4n3d', 0, null, 'da-nang', 'Sân bay Đà Nẵng', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-hue-4n3d', 1, null, 'da-nang', 'Ga Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-hue-4n3d', 2, null, 'da-nang', 'Bến xe Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-nui-than-tai-4n3d', 0, null, 'da-nang', 'Sân bay Đà Nẵng', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-nui-than-tai-4n3d', 1, null, 'da-nang', 'Ga Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-nui-than-tai-4n3d', 2, null, 'da-nang', 'Bến xe Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-cu-lao-cham-hue-5n4d', 0, null, 'da-nang', 'Sân bay Đà Nẵng', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-cu-lao-cham-hue-5n4d', 1, null, 'da-nang', 'Ga Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-cu-lao-cham-hue-5n4d', 2, null, 'da-nang', 'Bến xe Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-hue-phong-nha-5n4d', 0, null, 'da-nang', 'Sân bay Đà Nẵng', 'AIRPORT', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-hue-phong-nha-5n4d', 1, null, 'da-nang', 'Ga Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null),
  ('combo-da-nang-hoi-an-ba-na-hue-phong-nha-5n4d', 2, null, 'da-nang', 'Bến xe Đà Nẵng', 'STATION', 'TICKET', null, null, 0, 'NONE', 'PER_GUEST', null::bigint, null::bigint, null::bigint, null, null)
) as v(slug, position, route_label, area_slug, place_name, kind, time_mode, pickup_time, pickup_time_to,
  day_offset, adjust_type, adjust_unit, amount_adult, amount_child, amount_infant, dropoff_note, note)
join group_tours t on t.slug = v.slug and t.deleted_at is null and t.website_id = '00000000-0000-4000-8000-000000000003'
join pickup_areas a on a.slug = v.area_slug and a.website_id = t.website_id
left join pickup_places p on p.area_id = a.id and p.name = v.place_name
where not exists (select 1 from group_tour_pickups g where g.tour_id = t.id);
