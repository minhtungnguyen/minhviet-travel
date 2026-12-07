-- 0029_page_comments.sql
-- Permissions for Admin → Bình luận (brief mục 19).
-- Requires migrations/0032_page_comments.sql and policies/0018_page_comments_policies.sql.
-- No comments are seeded: every comment on the site comes from a real visitor.
-- Safe to re-run.

insert into permissions (key, module, action, description) values
  ('comment.read', 'comment', 'read', 'Xem bình luận, câu hỏi của khách (kể cả email riêng)'),
  ('comment.moderate', 'comment', 'moderate', 'Duyệt, ẩn, đánh dấu spam, trả lời bình luận và xác minh khách đã tham gia tour')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'MARKETING', 'SALES')
  and p.key in ('comment.read', 'comment.moderate')
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('OPERATION', 'BOOKING', 'VIEWER') and p.key = 'comment.read'
on conflict do nothing;
