-- 0051_supplier_price_sheets_policies.sql
-- Purpose: RLS + guards for migrations/0071_supplier_price_sheets.sql.
--   Link bảng và Com là GIÁ VỐN, nên dùng đúng quyền giá vốn đang có:
--     xem  = group_tour.cost.read    (SUPER_ADMIN, CEO, CHIEF_ACCOUNTANT, ACCOUNTANT)
--     sửa  = group_tour.cost.update  (cùng 4 vai trò)
--   Người dùng chỉ ghi được các cột cấu hình; kết quả đọc do máy chủ ghi.
--   Không ai xóa: tắt theo dõi bằng ô "Đang theo dõi".
--
-- Rollback:
--   drop trigger if exists supplier_price_sheets_guard on supplier_price_sheets;
--   drop function if exists supplier_price_sheets_guard();
--   drop policy if exists "supplier_price_sheets_read" on supplier_price_sheets;
--   drop policy if exists "supplier_price_sheets_insert" on supplier_price_sheets;
--   drop policy if exists "supplier_price_sheets_update" on supplier_price_sheets;
--   drop policy if exists "supplier_price_sheet_changes_read" on supplier_price_sheet_changes;

alter table supplier_price_sheets enable row level security;
alter table supplier_price_sheet_changes enable row level security;
alter table supplier_schedule_reminders enable row level security;
revoke all on supplier_price_sheets, supplier_price_sheet_changes, supplier_schedule_reminders from anon, authenticated;
grant select on supplier_price_sheets, supplier_price_sheet_changes to authenticated;
grant insert (website_id, supplier_id, category_key, label, sheet_id, skipped_tabs, enabled, remind_days) on supplier_price_sheets to authenticated;
grant update (category_key, label, sheet_id, skipped_tabs, enabled, remind_days) on supplier_price_sheets to authenticated;
grant all on supplier_price_sheets, supplier_price_sheet_changes, supplier_schedule_reminders to service_role;

drop policy if exists "supplier_price_sheets_read" on supplier_price_sheets;
create policy "supplier_price_sheets_read" on supplier_price_sheets for select to authenticated
  using ((select auth_has_permission('group_tour.cost.read')) and website_id in (select auth_user_website_ids()));
drop policy if exists "supplier_price_sheets_insert" on supplier_price_sheets;
create policy "supplier_price_sheets_insert" on supplier_price_sheets for insert to authenticated
  with check (auth_has_permission('group_tour.cost.update') and website_id in (select auth_user_website_ids()));
drop policy if exists "supplier_price_sheets_update" on supplier_price_sheets;
create policy "supplier_price_sheets_update" on supplier_price_sheets for update to authenticated
  using (auth_has_permission('group_tour.cost.update') and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('group_tour.cost.update') and website_id in (select auth_user_website_ids()));
drop policy if exists "supplier_price_sheet_changes_read" on supplier_price_sheet_changes;
create policy "supplier_price_sheet_changes_read" on supplier_price_sheet_changes for select to authenticated
  using ((select auth_has_permission('group_tour.cost.read')) and website_id in (select auth_user_website_ids()));

-- Right website; another link or another choice of tabs starts a fresh reading, never a comparison with the old table.
create or replace function supplier_price_sheets_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from suppliers s where s.id = new.supplier_id and s.website_id = new.website_id) then
    raise exception 'Nhà cung cấp không thuộc website này' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and (new.sheet_id is distinct from old.sheet_id or new.skipped_tabs is distinct from old.skipped_tabs) then
    new.programs := null;
    new.checked_at := null;
    new.changed_at := null;
    new.error := null;
    new.alerted_at := null;
  end if;
  if tg_op = 'UPDATE' and new.sheet_id is distinct from old.sheet_id then
    new.tabs := '{}';
  end if;
  if auth.uid() is not null then
    new.updated_by := auth.uid();
    if tg_op = 'INSERT' then new.created_by := auth.uid(); end if;
  end if;
  return new;
end;
$$;
revoke execute on function supplier_price_sheets_guard() from public, anon, authenticated;
drop trigger if exists supplier_price_sheets_guard on supplier_price_sheets;
create trigger supplier_price_sheets_guard before insert or update on supplier_price_sheets
  for each row execute function supplier_price_sheets_guard();
