-- 0047_content_service_topics.sql
-- Seed for migrations/0047 + policies/0030: the "Chủ đề dịch vụ liên quan"
-- list of the main website, and a SAFE backfill of article links.
-- Safe to re-run (on conflict do nothing / do not overwrite edited names).
--
-- Topics: one per service that has a real public page today (route map in
-- lib/content/service-topic-routes.ts). Names/descriptions/order can be
-- edited later; `key` must never change.
--
-- Backfill rule (only where the meaning is certain): an article whose
-- primary category IS the service gets that topic.
--   ve-may-bay        -> ve-may-bay
--   visa              -> visa
--   bao-hiem-du-lich  -> bao-hiem
--   doanh-nghiep-mice -> mice
-- NOT backfilled (mixed or unclear, editors link by hand): khach-san-du-thuyen
-- (hotels and cruises mixed), tin-minh-viet, du-lich-viet-nam,
-- du-lich-quoc-te, uu-dai.
--
-- Rollback: delete from content_article_service_topics; delete from content_service_topics;

insert into content_service_topics (website_id, key, name, description, position)
select w.id, t.key, t.name, t.description, t.position
from websites w
cross join (values
  ('ve-may-bay', 'Vé máy bay', 'Bài giúp khách chọn hành trình, hạng vé, hành lý, đặt vé đoàn.', 1),
  ('ve-vui-choi', 'Vé vui chơi', 'Kinh nghiệm chọn và dùng vé công viên, khu vui chơi.', 2),
  ('tour', 'Tour du lịch', 'Tour ghép, tour riêng, tour thiết kế trong nước và quốc tế.', 3),
  ('khach-san-resort', 'Khách sạn & resort', 'Chọn nơi lưu trú, đặt phòng cá nhân và công tác.', 4),
  ('du-thuyen', 'Du thuyền', 'Du thuyền vịnh Hạ Long, Lan Hạ và du thuyền sông.', 5),
  ('thue-xe', 'Thuê xe', 'Thuê xe du lịch, xe đưa đón, xe đoàn.', 6),
  ('visa', 'Visa', 'Thủ tục visa, hộ chiếu, xuất nhập cảnh.', 7),
  ('bao-hiem', 'Bảo hiểm du lịch', 'Chọn và sử dụng bảo hiểm du lịch.', 8),
  ('combo', 'Combo du lịch', 'Combo vé máy bay, khách sạn và dịch vụ đi kèm.', 9),
  ('mice', 'MICE & sự kiện', 'Hội nghị, du lịch khen thưởng, gala, team building.', 10)
) as t(key, name, description, position)
where lower(w.domain) = 'minhviettravel.com'
on conflict (website_id, key) do nothing;

insert into content_article_service_topics (article_id, topic_id)
select a.id, t.id
from content_articles a
join content_categories c on c.id = a.primary_category_id
join (values
  ('ve-may-bay', 've-may-bay'),
  ('visa', 'visa'),
  ('bao-hiem-du-lich', 'bao-hiem'),
  ('doanh-nghiep-mice', 'mice')
) as m(category_slug, topic_key) on m.category_slug = lower(c.slug)
join content_service_topics t on t.website_id = a.website_id and t.key = m.topic_key
where a.deleted_at is null
on conflict (article_id, topic_id) do nothing;
