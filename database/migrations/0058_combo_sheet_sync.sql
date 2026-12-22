-- 0058_combo_sheet_sync.sql
-- Combo du lịch, step 2 (owner 22/12/2026: seats and 2027 prices follow the
-- supplier's Google Sheet by themselves). Additive only. Needs 0057 + policies/0038.
--
--   combos.sheet_*          which public Google Sheet to read, and how the last read went
--   combos.price_sync       what may go on the website without a person:
--                             NEW_ONLY  dates that had no price yet (default)
--                             NONE      seats, times and dates only; every price waits
--                             ALL       price changes too, except suspicious ones
--   sync_combo_schedule()   writes one reading in one transaction; server only
--   apply_combo_import()    replaced: approving a sheet comparison no longer puts
--                           older seat numbers back
--
-- The new columns have no anon grant (policies/0038 grants columns by name).
--
-- Rollback:
--   drop function if exists sync_combo_schedule(uuid, jsonb, timestamptz, jsonb);
--   alter table combos drop column if exists sheet_id, drop column if exists sheet_sync,
--     drop column if exists price_sync, drop column if exists sheet_checked_at,
--     drop column if exists sheet_error, drop column if exists sheet_alerted_at, drop column if exists sheet_result;
--   Then run the apply_combo_import() part of 0057 again.

alter table combos add column if not exists sheet_id text;
alter table combos add column if not exists sheet_sync boolean not null default false;
alter table combos add column if not exists price_sync text not null default 'NEW_ONLY';
alter table combos add column if not exists sheet_checked_at timestamptz;
alter table combos add column if not exists sheet_error text;
alter table combos add column if not exists sheet_alerted_at timestamptz;
-- Counts of the last reading, for the admin screen.
alter table combos add column if not exists sheet_result jsonb;

alter table combos drop constraint if exists combos_sheet_id_check;
alter table combos add constraint combos_sheet_id_check check (sheet_id is null or sheet_id ~ '^[A-Za-z0-9_-]{20,100}$');
alter table combos drop constraint if exists combos_sheet_sync_check;
alter table combos add constraint combos_sheet_sync_check check (not sheet_sync or sheet_id is not null);
alter table combos drop constraint if exists combos_price_sync_check;
alter table combos add constraint combos_price_sync_check check (price_sync in ('NEW_ONLY', 'NONE', 'ALL'));

-- p_changes: [{ "do": ["INSERT"|"PRICE"|"TIME"|"SEATS"], "row": {...}, "before": {...} }]
-- Never reopens or hides a date: staff may have hidden it on purpose, and a date
-- that left the sheet arrives here as 0 seats, so it comes back by itself.
-- A price is only replaced when it is still the one the comparison saw.
create or replace function sync_combo_schedule(p_combo uuid, p_changes jsonb, p_checked_at timestamptz, p_result jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  ch jsonb;
  r jsonb;
  dep uuid;
  n integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('combo_import:' || p_combo::text));
  for ch in select value from jsonb_array_elements(p_changes) loop
    r := ch->'row';
    dep := null;
    if ch->'do' ? 'INSERT' then
      insert into combo_departures
        (combo_id, departure_date, return_date, outbound_code, outbound_time, return_code, return_time, prices, is_open)
      values
        (p_combo, (r->>'departureDate')::date, (r->>'returnDate')::date, coalesce(r->>'outboundCode', ''), r->>'outboundTime',
         coalesce(r->>'returnCode', ''), r->>'returnTime', coalesce(r->'prices', '{}'::jsonb), true)
      on conflict (combo_id, departure_date, return_date, outbound_code, return_code) do nothing
      returning id into dep;
    else
      update combo_departures d set
        outbound_time = case when ch->'do' ? 'TIME' then r->>'outboundTime' else d.outbound_time end,
        return_time = case when ch->'do' ? 'TIME' then r->>'returnTime' else d.return_time end,
        prices = case when ch->'do' ? 'PRICE' and d.prices = coalesce(ch->'before'->'prices', '{}'::jsonb) then coalesce(r->'prices', '{}'::jsonb) else d.prices end
       where d.combo_id = p_combo and d.departure_date = (r->>'departureDate')::date and d.return_date = (r->>'returnDate')::date
         and d.outbound_code = coalesce(r->>'outboundCode', '') and d.return_code = coalesce(r->>'returnCode', '')
      returning d.id into dep;
    end if;
    if dep is not null then
      n := n + 1;
      if ch->'do' ?| array['INSERT', 'SEATS'] then
        insert into combo_departure_seats (departure_id, seats_left, updated_at) values (dep, (r->>'seats')::integer, now())
        on conflict (departure_id) do update set seats_left = excluded.seats_left, updated_at = now();
      end if;
    end if;
  end loop;
  update combos set seats_checked_at = greatest(seats_checked_at, p_checked_at), sheet_checked_at = p_checked_at,
    sheet_error = null, sheet_alerted_at = null, sheet_result = p_result where id = p_combo;
  if not found then
    raise exception 'Không tìm thấy combo' using errcode = 'P0002';
  end if;
  return n;
end;
$$;
revoke execute on function sync_combo_schedule(uuid, jsonb, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function sync_combo_schedule(uuid, jsonb, timestamptz, jsonb) to service_role;

-- Same as 0057 except the two lines marked 0058.
create or replace function apply_combo_import(p_import uuid, p_keys text[])
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  imp combo_imports%rowtype;
  ch jsonb;
  r jsonb;
  dep uuid;
  n integer := 0;
begin
  select * into imp from combo_imports where id = p_import;
  if not found then
    raise exception 'Không tìm thấy lần nhập' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtext('combo_import:' || imp.combo_id::text));
  select * into imp from combo_imports where id = p_import;
  if imp.status <> 'PENDING' then
    raise exception 'Lần nhập này đã được xử lý' using errcode = '23514';
  end if;
  -- Changes were compared with the schedule as it was then; a newer approval makes them stale.
  if exists (select 1 from combo_imports o where o.combo_id = imp.combo_id and o.status = 'APPLIED' and o.applied_at > imp.created_at) then
    raise exception 'Đã có lần nhập khác được duyệt sau bản này. Hãy tải file lên lại' using errcode = '23514';
  end if;

  for ch in select value from jsonb_array_elements(imp.changes) where value->>'key' = any(p_keys) loop
    r := ch->'row';
    if ch->'kinds' ? 'MISSING' then
      update combo_departures set is_open = false
       where combo_id = imp.combo_id and departure_date = (r->>'departureDate')::date and return_date = (r->>'returnDate')::date
         and outbound_code = coalesce(r->>'outboundCode', '') and return_code = coalesce(r->>'returnCode', '')
      returning id into dep;
    else
      insert into combo_departures as d
        (combo_id, departure_date, return_date, outbound_code, outbound_time, return_code, return_time, prices, is_open)
      values
        (imp.combo_id, (r->>'departureDate')::date, (r->>'returnDate')::date, coalesce(r->>'outboundCode', ''), r->>'outboundTime',
         coalesce(r->>'returnCode', ''), r->>'returnTime', coalesce(r->'prices', '{}'::jsonb), true)
      on conflict (combo_id, departure_date, return_date, outbound_code, return_code) do update
        set outbound_time = excluded.outbound_time, return_time = excluded.return_time, prices = excluded.prices, is_open = true
      returning d.id into dep;
      insert into combo_departure_seats (departure_id, seats_left, updated_at)
      values (dep, (r->>'seats')::integer, now())
      on conflict (departure_id) do update set seats_left = excluded.seats_left, updated_at = now()
        where imp.source_kind <> 'GOOGLE_SHEET'; -- 0058: the sheet sync keeps seats newer than this comparison
    end if;
    if dep is null then
      raise exception 'Không cập nhật được dòng %', ch->>'key' using errcode = '42501';
    end if;
    dep := null;
    n := n + 1;
  end loop;

  update combo_imports set status = 'APPLIED', applied_keys = p_keys, applied_by = auth.uid(), applied_at = now() where id = p_import;
  if not found then
    raise exception 'Missing permission: combo.publish' using errcode = '42501';
  end if;
  update combos set seats_checked_at = greatest(seats_checked_at, imp.created_at) /* 0058 */ where id = imp.combo_id;
  if not found then
    raise exception 'Missing permission: combo.manage' using errcode = '42501';
  end if;
  return n;
end;
$$;

revoke execute on function apply_combo_import(uuid, text[]) from public, anon;
grant execute on function apply_combo_import(uuid, text[]) to authenticated;
