-- 0041_phu_quoc_bo_chu_land_tour.sql
-- "Land tour ghép" là từ nội bộ của Minh Việt (sản phẩm cấp cho khách lẻ),
-- không hiện cho khách. Đổi tên và chữ hiển thị của 2 tour Phú Quốc:
--   "Phú Quốc land tour ghép 4N3Đ: ..." -> "Phú Quốc 4N3Đ: Nam Đảo – Bắc Đảo – Grand World"
--   "Phú Quốc land tour ghép 3N2Đ: ..." -> "Phú Quốc 3N2Đ: Nam Đảo – câu cá, lặn ngắm san hô"
-- Giữ nguyên giá, lịch, slug (đường dẫn cũ vẫn chạy), trạng thái xuất bản.
-- Mỗi cột chỉ đổi khi còn đúng chữ cũ, nên không ghi đè nội dung nhân viên đã sửa trong Admin.
-- Chạy lại nhiều lần vẫn an toàn.

begin;

update group_tours set name = 'Phú Quốc 4N3Đ: Nam Đảo – Bắc Đảo – Grand World', updated_at = now()
where slug = 'phu-quoc-land-tour-ghep-4n3d'
  and name = 'Phú Quốc land tour ghép 4N3Đ: Nam Đảo – Bắc Đảo – Grand World';

update group_tours set name = 'Phú Quốc 3N2Đ: Nam Đảo – câu cá, lặn ngắm san hô', updated_at = now()
where slug = 'phu-quoc-land-tour-ghep-3n2d'
  and name = 'Phú Quốc land tour ghép 3N2Đ: Nam Đảo – câu cá, lặn ngắm san hô';

update group_tours set summary = regexp_replace(summary, '^Land tour ghép Phú Quốc ', 'Tour Phú Quốc '), updated_at = now()
where slug in ('phu-quoc-land-tour-ghep-3n2d', 'phu-quoc-land-tour-ghep-4n3d')
  and summary like 'Land tour ghép Phú Quốc %';

update group_tours set themes = array_remove(themes, 'Land tour'), updated_at = now()
where slug in ('phu-quoc-land-tour-ghep-3n2d', 'phu-quoc-land-tour-ghep-4n3d')
  and 'Land tour' = any(themes);

update group_tours set transport_note = regexp_replace(transport_note, '^Land tour: đón', 'Đón'), updated_at = now()
where slug in ('phu-quoc-land-tour-ghep-3n2d', 'phu-quoc-land-tour-ghep-4n3d')
  and transport_note like 'Land tour: đón%';

update group_tours set hotel_note = replace(hotel_note, 'giá land không phòng cộng giá phòng thực tế', 'giá tour không gồm khách sạn cộng giá phòng thực tế'), updated_at = now()
where slug in ('phu-quoc-land-tour-ghep-3n2d', 'phu-quoc-land-tour-ghep-4n3d')
  and hotel_note like '%giá land không phòng cộng giá phòng thực tế%';

update group_tours set price_options = replace(replace(price_options::text,
    '"Land tour không phòng"', '"Không gồm khách sạn"'),
    '"Giá land không phòng cộng giá phòng thực tế"', '"Giá tour không gồm khách sạn cộng giá phòng thực tế"')::jsonb,
  updated_at = now()
where slug in ('phu-quoc-land-tour-ghep-3n2d', 'phu-quoc-land-tour-ghep-4n3d')
  and (price_options::text like '%"Land tour không phòng"%' or price_options::text like '%"Giá land không phòng cộng giá phòng thực tế"%');

commit;
