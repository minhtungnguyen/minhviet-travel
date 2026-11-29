-- 0012_content_hub.sql
-- Permissions, role grants, the 8 initial categories and one editorial
-- byline for the Content Hub (database/migrations/0020_content_hub.sql).
-- Idempotent: safe to re-run.
--
-- Role grants are the default proposed in CONTENT-HUB-AUDIT.md §4.3.
-- Open decision: whether MARKETING may publish without MANAGER review.
-- Until the Project Owner decides, MARKETING drafts and submits; MANAGER
-- reviews and publishes.

insert into permissions (key, module, action, description) values
  ('content.article.read', 'content', 'read', 'View articles including drafts'),
  ('content.article.create', 'content', 'create', 'Create article drafts'),
  ('content.article.update', 'content', 'update', 'Edit article drafts and submit them for review'),
  ('content.article.review', 'content', 'review', 'Approve articles submitted for review'),
  ('content.article.publish', 'content', 'publish', 'Publish, schedule, unpublish and edit live articles'),
  ('content.article.delete', 'content', 'delete', 'Soft-delete articles'),
  ('content.taxonomy.manage', 'content', 'manage', 'Manage content categories and tags'),
  ('content.author.manage', 'content', 'manage', 'Manage author profiles')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN') and p.key like 'content.%'
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key = 'MANAGER' and p.key like 'content.%'
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key = 'MARKETING' and p.key = any(array[
  'content.article.read', 'content.article.create', 'content.article.update',
  'content.taxonomy.manage', 'content.author.manage'
])
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SALES', 'BOOKING', 'OPERATION', 'VIEWER') and p.key = 'content.article.read'
on conflict do nothing;

-- Categories for the main website (resolved by domain, not by a fixed id).
insert into content_categories (website_id, locale, slug, name, description, position)
select w.id, 'vi', c.slug, c.name, c.description, c.position
from websites w
cross join (values
  ('tin-minh-viet', 'Tin tức Minh Việt', 'Hoạt động, sự kiện và dấu ấn của Minh Việt Travel.', 1),
  ('du-lich-viet-nam', 'Du lịch Việt Nam', 'Kinh nghiệm, điểm đến và lịch trình du lịch trong nước.', 2),
  ('du-lich-quoc-te', 'Du lịch quốc tế', 'Cẩm nang điểm đến và kinh nghiệm du lịch nước ngoài.', 3),
  ('doanh-nghiep-mice', 'Doanh nghiệp & MICE', 'Du lịch doanh nghiệp, hội nghị, sự kiện và team building.', 4),
  ('ve-may-bay', 'Vé máy bay', 'Mẹo săn vé, quy định hành lý và kinh nghiệm bay.', 5),
  ('khach-san-du-thuyen', 'Khách sạn & Du thuyền', 'Gợi ý lưu trú và trải nghiệm du thuyền.', 6),
  ('visa', 'Visa & Xuất nhập cảnh', 'Thủ tục visa, hộ chiếu và quy định xuất nhập cảnh.', 7),
  ('bao-hiem-du-lich', 'Bảo hiểm du lịch', 'Kiến thức chọn và sử dụng bảo hiểm du lịch.', 8)
) as c(slug, name, description, position)
where lower(w.domain) = 'minhviettravel.com'
on conflict (website_id, locale, lower(slug)) where deleted_at is null
do update set name = excluded.name, description = excluded.description, position = excluded.position;

insert into content_authors (slug, display_name, position_title, bio)
values (
  'ban-bien-tap',
  'Ban biên tập Minh Việt Travel',
  'Ban biên tập',
  'Nội dung do đội ngũ điều hành tour, MICE và chăm sóc khách hàng của Minh Việt Travel biên soạn và kiểm duyệt.'
)
on conflict (lower(slug)) do update set display_name = excluded.display_name;
