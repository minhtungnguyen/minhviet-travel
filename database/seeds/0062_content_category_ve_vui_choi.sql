-- 0062_content_category_ve_vui_choi.sql
-- Adds the news category "Vé vui chơi & Khu giải trí" (slug ve-vui-choi) to
-- the main website, right after "Khách sạn & Du thuyền" (position 6), and
-- moves the Grand World ticket article into it.
--
-- Data only (no schema change). Safe to re-run:
--   * the category insert does nothing if the slug already exists (keeps any
--     name/description edited later);
--   * positions are set to fixed values;
--   * the article move only touches that one slug and only while it is still
--     in "Du lịch Việt Nam".
--
-- Run as ONE transaction (begin … commit) in the Supabase SQL editor.
--
-- Rollback (in one transaction):
--   update content_articles a set primary_category_id = c.id
--     from content_categories c, websites w
--     where w.id = a.website_id and lower(w.domain) = 'minhviettravel.com'
--       and c.website_id = w.id and c.locale = 'vi' and lower(c.slug) = 'du-lich-viet-nam' and c.deleted_at is null
--       and a.slug = 'cap-nhat-trai-nghiem-gia-ve-tinh-hoa-viet-nam-tai-grand-world-phu-quoc-tu-12-12-2026';
--   delete from content_categories c using websites w
--     where w.id = c.website_id and lower(w.domain) = 'minhviettravel.com' and c.locale = 'vi' and lower(c.slug) = 've-vui-choi'
--       and not exists (select 1 from content_articles a where a.primary_category_id = c.id);
--   update content_categories c set position = v.position
--     from websites w, (values ('visa', 7), ('bao-hiem-du-lich', 8), ('uu-dai', 9)) as v(slug, position)
--     where w.id = c.website_id and lower(w.domain) = 'minhviettravel.com' and c.locale = 'vi' and lower(c.slug) = v.slug and c.deleted_at is null;

-- 1. The category.
insert into content_categories (website_id, locale, slug, name, description, position)
select w.id, 'vi', 've-vui-choi', 'Vé vui chơi & Khu giải trí',
       'Kinh nghiệm chọn vé, giờ mở cửa và trải nghiệm tại khu vui chơi, công viên chủ đề.', 7
from websites w
where lower(w.domain) = 'minhviettravel.com'
on conflict (website_id, locale, lower(slug)) where deleted_at is null do nothing;

-- 2. Order of the filter chips on /tin-tuc: … Khách sạn & Du thuyền (6),
--    Vé vui chơi & Khu giải trí (7), Visa (8), Bảo hiểm (9), Ưu đãi (10).
update content_categories c
set position = v.position
from websites w,
     (values ('ve-vui-choi', 7), ('visa', 8), ('bao-hiem-du-lich', 9), ('uu-dai', 10)) as v(slug, position)
where w.id = c.website_id
  and lower(w.domain) = 'minhviettravel.com'
  and c.locale = 'vi'
  and lower(c.slug) = v.slug
  and c.deleted_at is null;

-- 3. The Grand World ticket article belongs in the new category (it is
--    already linked to service topic "ve-vui-choi").
update content_articles a
set primary_category_id = nc.id
from websites w
join content_categories nc on nc.website_id = w.id and nc.locale = 'vi' and lower(nc.slug) = 've-vui-choi' and nc.deleted_at is null
join content_categories oc on oc.website_id = w.id and oc.locale = 'vi' and lower(oc.slug) = 'du-lich-viet-nam' and oc.deleted_at is null
where lower(w.domain) = 'minhviettravel.com'
  and a.website_id = w.id
  and a.primary_category_id = oc.id
  and a.deleted_at is null
  and a.slug = 'cap-nhat-trai-nghiem-gia-ve-tinh-hoa-viet-nam-tai-grand-world-phu-quoc-tu-12-12-2026';
