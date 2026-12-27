-- policies/0039_combo_sheet_sync_policies.sql
-- Needs migrations/0058. A sheet that is switched on puts prices on the website
-- by itself, so choosing the sheet and the price rule needs the same right as
-- approving prices: combo.publish. The server's own sync has no user and passes.
--
-- Rollback:
--   drop trigger if exists combo_sheet_guard on combos;
--   drop function if exists combo_sheet_guard();

create or replace function combo_sheet_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not auth_has_permission('combo.publish')
     and (new.sheet_id, new.sheet_sync, new.price_sync) is distinct from
         (case when tg_op = 'UPDATE' then old.sheet_id end,
          case when tg_op = 'UPDATE' then old.sheet_sync else false end,
          case when tg_op = 'UPDATE' then old.price_sync else 'NEW_ONLY' end) then
    raise exception 'Missing permission: combo.publish' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function combo_sheet_guard() from public, anon, authenticated;
drop trigger if exists combo_sheet_guard on combos;
create trigger combo_sheet_guard before insert or update on combos
  for each row execute function combo_sheet_guard();
