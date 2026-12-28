-- 0075_move_articles_hai_phong.sql
-- Moves five articles about Hải Phòng from "Du lịch Việt Nam" into the new
-- child categories (0074). Article URLs do not change. Run AFTER 0074 and
-- after the code is deployed. Safe to re-run: only touches an article still
-- in "Du lịch Việt Nam".
--
-- Rollback:
--   update content_articles a set primary_category_id = o.id
--     from websites w join content_categories o on o.website_id = w.id and o.locale = 'vi' and lower(o.slug) = 'du-lich-viet-nam' and o.deleted_at is null
--     where lower(w.domain) = 'minhviettravel.com' and a.website_id = w.id
--       and a.primary_category_id in (select c.id from content_categories c where c.website_id = w.id and c.slug in ('hai-phong-nang-dong', 'check-in-cat-ba'))
--       and a.slug in (the five slugs below);

update content_articles a
set primary_category_id = n.id
from websites w
join content_categories o on o.website_id = w.id and o.locale = 'vi' and lower(o.slug) = 'du-lich-viet-nam' and o.deleted_at is null
cross join (values
  ('hai-phong-cuoi-tuan-26-27-12-le-hoi-am-thuc-marathon-va-huong-di-du-lich-moi', 'hai-phong-nang-dong'),
  ('rung-ngap-man-hai-phong-diem-hen-du-lich-sinh-thai', 'hai-phong-nang-dong'),
  ('lan-dau-tien-xuat-hien-tai-bang-la-do-son-hai-phong-tour-trai-nghiem-giao-duc-farm-experience', 'hai-phong-nang-dong'),
  ('cat-ba-dat-muc-tieu-don-hon-5-trieu-luot-khach-trong-nam-2027', 'check-in-cat-ba'),
  ('vinh-ha-long-quan-dao-cat-ba-di-san-lien-tinh-dau-tien', 'check-in-cat-ba')
) as v(article_slug, category_slug)
join content_categories n on n.website_id = w.id and n.locale = 'vi' and n.slug = v.category_slug and n.deleted_at is null
where lower(w.domain) = 'minhviettravel.com'
  and a.website_id = w.id
  and a.locale = 'vi'
  and a.deleted_at is null
  and a.primary_category_id = o.id
  and a.slug = v.article_slug;
