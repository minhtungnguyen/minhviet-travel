-- 0074_content_categories_hai_phong.sql
-- Tin tức: parent category "Hải Phòng" (slug hai-phong, right after "Du lịch
-- Việt Nam") with four children (owner 28/12/2026). Data only, no schema
-- change: content_categories.parent_id exists since 0020. Safe to re-run:
-- existing categories keep any name/description/position edited in Admin.
--
-- Run BEFORE merging the code: the menu links to /tin-tuc/hai-phong. The
-- articles are moved by 0075, AFTER the deploy (older code does not show
-- child categories).
--
-- Run as ONE transaction (begin … commit).
--
-- Rollback (after rolling back 0075; keeps categories that hold articles):
--   delete from content_categories c using websites w
--     where w.id = c.website_id and lower(w.domain) = 'minhviettravel.com' and c.locale = 'vi'
--       and lower(c.slug) in ('hai-phong-nang-dong', 'hai-phong-foodtour', 'check-in-cat-ba', 'den-chua-phia-tay-hai-phong')
--       and not exists (select 1 from content_articles a where a.primary_category_id = c.id);
--   with gone as (
--     delete from content_categories c using websites w
--     where w.id = c.website_id and lower(w.domain) = 'minhviettravel.com' and c.locale = 'vi' and lower(c.slug) = 'hai-phong'
--       and not exists (select 1 from content_articles a where a.primary_category_id = c.id)
--       and not exists (select 1 from content_categories k where k.parent_id = c.id)
--     returning c.website_id)
--   update content_categories c set position = c.position - 1 from gone
--     where c.website_id = gone.website_id and c.locale = 'vi' and c.parent_id is null and c.deleted_at is null and c.position > 3;

-- 1. The parent; the main categories after "Du lịch Việt Nam" move one place, only when the parent is really added.
with base as (
  select w.id as website_id, coalesce(v.position, 2) as after_position
  from websites w
  left join content_categories v on v.website_id = w.id and v.locale = 'vi' and lower(v.slug) = 'du-lich-viet-nam' and v.deleted_at is null
  where lower(w.domain) = 'minhviettravel.com'
), added as (
  insert into content_categories (website_id, locale, slug, name, description, position)
  select website_id, 'vi', 'hai-phong', 'Hải Phòng',
         'Tin tức và cẩm nang du lịch Hải Phòng: sự kiện, ẩm thực, Cát Bà và đền chùa.', after_position + 1
  from base
  on conflict (website_id, locale, lower(slug)) where deleted_at is null do nothing
  returning website_id, position
)
update content_categories c
set position = c.position + 1
from added
where c.website_id = added.website_id
  and c.locale = 'vi'
  and c.parent_id is null
  and c.deleted_at is null
  and c.position >= added.position;

-- 2. The children (position = order inside the parent).
insert into content_categories (website_id, parent_id, locale, slug, name, description, position)
select p.website_id, p.id, 'vi', v.slug, v.name, v.description, v.position
from websites w
join content_categories p on p.website_id = w.id and p.locale = 'vi' and lower(p.slug) = 'hai-phong' and p.deleted_at is null
cross join (values
  ('hai-phong-nang-dong', 'Hải Phòng năng động & đổi mới', 'Sự kiện, lễ hội, điểm đến mới và nhịp đổi mới sáng tạo của thành phố cảng.', 1),
  ('hai-phong-foodtour', 'Hải Phòng Foodtour', 'Món ngon, địa chỉ ăn uống và gợi ý lịch ăn một ngày ở Hải Phòng.', 2),
  ('check-in-cat-ba', 'Check in Cát Bà', 'Cát Bà, vịnh Lan Hạ: góc chụp ảnh đẹp, mùa đi và kinh nghiệm tham quan.', 3),
  ('den-chua-phia-tay-hai-phong', 'Đền chùa phía Tây Hải Phòng', 'Côn Sơn, Kiếp Bạc, Văn Miếu Mao Điền và các đền chùa phía Tây thành phố.', 4)
) as v(slug, name, description, position)
where lower(w.domain) = 'minhviettravel.com'
on conflict (website_id, locale, lower(slug)) where deleted_at is null do nothing;
