-- 0051_ai_import_r2.sql
-- Permissions for AI Import R2 (migrations/0051_ai_import_items_events.sql,
-- policies/0033). Owner decisions 14/12/2026:
--   - ai_import.accept_incomplete: "Chấp nhận thiếu, nhập và đăng". Supplier
--     files are often incomplete; the owner or the highest role he names may
--     publish anyway (missing parts are hidden on the website). Wrong or
--     leaked data must still be fixed. Also needs group_tour.publish.
--   - ai_import.self_approve: may import tours from files he uploaded himself.
--     Everyone else needs a second person.
-- Both start with SUPER_ADMIN and CEO only; give them to another role in
-- Admin → Vai trò. ADMIN does not get them automatically (denylist in
-- policies/0007 and seeds/0003).
-- Roles that do not exist yet are skipped. Safe to re-run.
-- Rollback:
--   delete from role_permissions where permission_id in (select id from permissions
--     where key in ('ai_import.accept_incomplete', 'ai_import.self_approve'));
--   delete from permissions where key in ('ai_import.accept_incomplete', 'ai_import.self_approve');

insert into permissions (key, module, action, description) values
  ('ai_import.accept_incomplete', 'ai_import', 'accept_incomplete', 'Chấp nhận bản nháp AI còn thiếu thông tin, nhập và đăng ngay (cần thêm quyền đăng tour)'),
  ('ai_import.self_approve', 'ai_import', 'self_approve', 'Tự nhập tour từ file chính mình tải lên (người khác cần người duyệt thứ hai)')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'CEO')
  and p.key in ('ai_import.accept_incomplete', 'ai_import.self_approve')
on conflict do nothing;

-- Self-healing: an older "ADMIN gets everything" seed that re-ran must not
-- hand these two to ADMIN. Other roles are left alone (the owner may grant them).
delete from role_permissions rp
using roles r, permissions p
where rp.role_id = r.id and rp.permission_id = p.id
  and r.key = 'ADMIN'
  and p.key in ('ai_import.accept_incomplete', 'ai_import.self_approve');
