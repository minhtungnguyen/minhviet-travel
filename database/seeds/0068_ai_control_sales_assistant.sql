-- 0068_ai_control_sales_assistant.sql
-- Permissions for the AI switches and Trợ lý bán hàng.
-- Requires migrations/0059 and policies/0042. Roles that do not exist are skipped. Safe to re-run.
-- ADMIN is included because an ADMIN can only hand out roles whose permissions they hold (policies/0007).
--
-- Rollback:
--   delete from role_permissions where permission_id in (select id from permissions where key in ('ai_hub.control', 'sales_assistant.run'));
--   delete from permissions where key in ('ai_hub.control', 'sales_assistant.run');

insert into permissions (key, module, action, description) values
  ('ai_hub.control', 'ai_hub', 'control', 'Bật, tắt từng AI và dừng tất cả AI; xem sổ ghi của mọi AI'),
  ('sales_assistant.run', 'sales_assistant', 'run', 'Dùng Trợ lý bán hàng: tìm sản phẩm và soạn tin trả lời khách; tốn phí API')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'CEO') and p.key = 'ai_hub.control'
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'CEO', 'MANAGER', 'SALES_MANAGER', 'SALES') and p.key = 'sales_assistant.run'
on conflict do nothing;
