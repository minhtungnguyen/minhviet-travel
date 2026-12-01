-- 0028_river_cruise_areas.sql
-- Brief item 15 (homepage brief): /cruises is split into two groups,
-- "Du thuyền biển & vịnh" and "Du thuyền sông". The group lives in
-- showroom_areas.region ('Biển & vịnh' or 'Sông'), read by
-- lib/showroom/cruise-groups.ts. Areas with no region count as sea, so the
-- page is correct even before this seed runs; the seed only adds the three
-- river routes and labels the existing bays in Admin → Showroom.
--
-- Cover photos are sample photos from Wikimedia Commons (open licences,
-- credited on the page via Admin → Nội dung trang → Du thuyền →
-- riverGroup.photoCredit); replace them in Admin → Showroom → click the
-- area, then update or clear that credit line.
--
-- No ship, schedule or price is added: Minh Việt will add ships per river
-- in Admin → Showroom once confirmed. Until then each river shows a
-- "Nhận tư vấn" card.
--
-- Data only, no schema change. Safe to re-run: never overwrites an area
-- staff already edited, and skips a slug that already exists.
-- Same rows as lib/showroom/showroom-seed.ts (the page fallback).

-- 1. Label the existing cruise areas that have no group yet.
update showroom_areas
set region = 'Biển & vịnh'
where kind = 'CRUISE' and region is null;

-- 2. The three river routes, on every website that already has the cruise showroom.
with sites as (
  select distinct website_id from showroom_areas where kind = 'CRUISE'
)
insert into showroom_areas (id, website_id, kind, slug, name, region, description, cover_image, position)
select
  case when s.website_id = '00000000-0000-4000-8000-000000000003'::uuid then v.id::uuid else gen_random_uuid() end,
  s.website_id, 'CRUISE', v.slug, v.name, 'Sông', v.description, v.cover_image, v.position
from sites s
cross join (values
  ('7a1c0000-0000-4000-8000-000000000021', 'song-sai-gon', 'Sông Sài Gòn',
   'TP. Hồ Chí Minh. Tàu thường xuất phát từ khu bến Bạch Đằng ở trung tâm, đi dọc sông ngắm Thủ Thiêm và thành phố lên đèn.',
   '/images/showroom/du-thuyen-song/song-sai-gon.webp', 11),
  ('7a1c0000-0000-4000-8000-000000000022', 'song-han', 'Sông Hàn',
   'Đà Nẵng. Đi thuyền buổi tối qua cầu Rồng, cầu sông Hàn và cầu Trần Thị Lý khi hai bờ lên đèn.',
   '/images/showroom/du-thuyen-song/song-han.webp', 12),
  ('7a1c0000-0000-4000-8000-000000000023', 'song-huong', 'Sông Hương',
   'Huế. Thuyền ngược dòng lên chùa Thiên Mụ bên bờ sông, buổi tối nghe ca Huế trên thuyền.',
   '/images/showroom/du-thuyen-song/song-huong.webp', 13)
) as v(id, slug, name, description, cover_image, position)
where not exists (
  select 1 from showroom_areas a
  where a.website_id = s.website_id and a.kind = 'CRUISE' and lower(a.slug) = v.slug
)
on conflict (id) do nothing;
