-- 0057_scheduled_combos.sql
-- Purpose: "Combo du lịch" có lịch và giá (owner duyệt thiết kế 22/12/2026,
-- "duyệt, giá chờ duyệt"). First product: vé Sun PhuQuoc Airways + khách sạn
-- Phú Quốc, giá bán lẻ cho từng khách, theo từng cặp chuyến bay.
--
--   combos                  one row per combo (one per departure city):
--                           what it contains, price classes, age bands, text.
--   combo_departures        one row per date pair AND flight pair, because the
--                           same day has several flights at different prices
--                           (group_tour_departures allows one row per day only).
--   combo_departure_seats   number of seats left. Staff only: the public sees
--                           combo_departures.availability, kept by a trigger.
--   combo_imports           each supplier file read by the app: the proposed
--                           changes, who approved them and when. New prices reach
--                           the website only through apply_combo_import().
--
-- Not the same thing as the quote-based combos of /combo (CMS page `combo`),
-- which stay as they are.
--
-- Additive only. RLS in policies/0038, permissions + two draft combos in seeds/0067.
--
-- Rollback (policies/0038 rollback first, then):
--   drop function if exists apply_combo_import(uuid, text[]);
--   drop table if exists combo_imports;
--   drop table if exists combo_departure_seats;
--   drop table if exists combo_departures;
--   drop table if exists combos;
--   drop function if exists combo_seats_sync();
--   drop function if exists combo_threshold_sync();
--   drop function if exists combo_availability(integer, integer);
--   drop function if exists combo_prices_valid(jsonb);

-- { "<class>": { "<age band>": <VND> } }: whole VND, 1.000đ to 1 tỷ. Empty object = "Liên hệ".
create or replace function combo_prices_valid(prices jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(prices) is distinct from 'object' then false
    else not exists (
      select 1
      from jsonb_each(prices) c
      where jsonb_typeof(c.value) <> 'object'
         or exists (
           select 1 from jsonb_each(case when jsonb_typeof(c.value) = 'object' then c.value else '{}'::jsonb end) b
           where case when jsonb_typeof(b.value) = 'number'
                      then b.value::text !~ '^[0-9]+$' or b.value::text::numeric not between 1000 and 1000000000
                      else true end
         )
    )
  end;
$$;
revoke execute on function combo_prices_valid(jsonb) from public, anon;
grant execute on function combo_prices_valid(jsonb) to authenticated, service_role;

-- 1. combos -------------------------------------------------------------------
create table if not exists combos (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 120),
  name text not null check (length(btrim(name)) between 2 and 200),
  summary text not null default '' check (length(summary) <= 600),
  departure_city text check (departure_city is null or length(departure_city) <= 80),
  destination text not null check (length(btrim(destination)) between 2 and 80),
  -- What the price covers. Free per combo: flight + hotel, hotel + park ticket...
  components text[] not null default '{}'
    check (components <@ array['FLIGHT', 'HOTEL', 'TICKET', 'TRANSFER', 'MEAL', 'TOUR', 'CRUISE']::text[]),
  carrier text check (carrier is null or length(carrier) <= 80),
  -- [{ "key": "h4", "label": "Khách sạn 4 sao", "detail": "...", "match": ["4*"] }]
  price_classes jsonb not null default '[]'::jsonb check (jsonb_typeof(price_classes) = 'array' and jsonb_array_length(price_classes) <= 10),
  -- [{ "key": "adult", "label": "Người lớn", "minAge": 12, "maxAge": 120 }]
  age_bands jsonb not null default '[]'::jsonb check (jsonb_typeof(age_bands) = 'array' and jsonb_array_length(age_bands) <= 8),
  highlights jsonb not null default '[]'::jsonb check (jsonb_typeof(highlights) = 'array'),
  includes jsonb not null default '[]'::jsonb check (jsonb_typeof(includes) = 'array'),
  excludes jsonb not null default '[]'::jsonb check (jsonb_typeof(excludes) = 'array'),
  notes jsonb not null default '[]'::jsonb check (jsonb_typeof(notes) = 'array'),
  cancellation_policy jsonb not null default '[]'::jsonb check (jsonb_typeof(cancellation_policy) = 'array'),
  gallery jsonb not null default '[]'::jsonb check (jsonb_typeof(gallery) = 'array'),
  -- "Sắp hết" from this many seats down; requests stop N days before departure.
  low_seat_threshold smallint not null default 10 check (low_seat_threshold between 0 and 200),
  booking_cutoff_days smallint not null default 2 check (booking_cutoff_days between 0 and 60),
  -- Seat status older than this many hours is shown as "Liên hệ xác nhận chỗ".
  seats_fresh_hours smallint not null default 24 check (seats_fresh_hours between 1 and 720),
  seats_checked_at timestamptz,
  is_featured boolean not null default false,
  position integer not null default 0,
  seo_title text,
  seo_description text,
  -- Staff only (no anon grant): supplier, how to recognise the combo's tab in
  -- the supplier file, internal notes.
  supplier_id uuid references suppliers(id) on delete restrict,
  source_match text check (source_match is null or length(source_match) between 2 and 120),
  internal_note text check (internal_note is null or length(internal_note) <= 4000),
  status cms_lifecycle_status not null default 'DRAFT' check (status in ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  published_at timestamptz,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists combos_slug_uniq on combos(website_id, slug) where deleted_at is null;
create index if not exists combos_listing_idx on combos(website_id, status, position) where deleted_at is null;
create index if not exists combos_supplier_idx on combos(supplier_id) where supplier_id is not null;
drop trigger if exists combos_set_updated_at on combos;
create trigger combos_set_updated_at before update on combos
  for each row execute function set_updated_at();

-- 2. combo_departures ---------------------------------------------------------
create table if not exists combo_departures (
  id uuid primary key default gen_random_uuid(),
  combo_id uuid not null references combos(id) on delete cascade,
  departure_date date not null,
  return_date date not null,
  -- Flight numbers ('' when the combo has no flight) so the unique key always works.
  outbound_code text not null default '' check (length(outbound_code) <= 12),
  outbound_time text check (outbound_time is null or outbound_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  return_code text not null default '' check (length(return_code) <= 12),
  return_time text check (return_time is null or return_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  prices jsonb not null default '{}'::jsonb check (combo_prices_valid(prices)),
  -- OPEN còn chỗ, LIMITED sắp hết, FULL hết chỗ, ASK chưa có số chỗ.
  availability text not null default 'ASK' check (availability in ('OPEN', 'LIMITED', 'FULL', 'ASK')),
  -- false = taken off the website (supplier dropped the row, or staff hid it).
  is_open boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (return_date >= departure_date and return_date <= departure_date + 60),
  unique (combo_id, departure_date, return_date, outbound_code, return_code)
);
create index if not exists combo_departures_date_idx on combo_departures(combo_id, departure_date) where is_open;
drop trigger if exists combo_departures_set_updated_at on combo_departures;
create trigger combo_departures_set_updated_at before update on combo_departures
  for each row execute function set_updated_at();

-- 3. combo_departure_seats (staff only) ---------------------------------------
create table if not exists combo_departure_seats (
  departure_id uuid primary key references combo_departures(id) on delete cascade,
  seats_left integer check (seats_left is null or seats_left between 0 and 10000),
  updated_at timestamptz not null default now()
);

create or replace function combo_availability(seats integer, threshold integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when seats is null then 'ASK' when seats <= 0 then 'FULL' when seats <= threshold then 'LIMITED' else 'OPEN' end;
$$;
revoke execute on function combo_availability(integer, integer) from public, anon, authenticated;

-- Seat number → public label. The number itself never leaves the staff table.
create or replace function combo_seats_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    update combo_departures set availability = 'ASK' where id = old.departure_id and availability <> 'ASK';
    return old;
  end if;
  update combo_departures d
     set availability = combo_availability(new.seats_left, c.low_seat_threshold)
    from combos c
   where d.id = new.departure_id and c.id = d.combo_id
     and d.availability is distinct from combo_availability(new.seats_left, c.low_seat_threshold);
  return new;
end;
$$;
revoke execute on function combo_seats_sync() from public, anon, authenticated;
drop trigger if exists combo_seats_sync on combo_departure_seats;
create trigger combo_seats_sync after insert or update or delete on combo_departure_seats
  for each row execute function combo_seats_sync();

create or replace function combo_threshold_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update combo_departures d
     set availability = combo_availability(s.seats_left, new.low_seat_threshold)
    from combo_departure_seats s
   where d.combo_id = new.id and s.departure_id = d.id
     and d.availability is distinct from combo_availability(s.seats_left, new.low_seat_threshold);
  return new;
end;
$$;
revoke execute on function combo_threshold_sync() from public, anon, authenticated;
drop trigger if exists combo_threshold_sync on combos;
create trigger combo_threshold_sync after update of low_seat_threshold on combos
  for each row when (new.low_seat_threshold is distinct from old.low_seat_threshold)
  execute function combo_threshold_sync();

-- 4. combo_imports ------------------------------------------------------------
create table if not exists combo_imports (
  id uuid primary key default gen_random_uuid(),
  combo_id uuid not null references combos(id) on delete cascade,
  source_kind text not null default 'EXCEL' check (source_kind in ('EXCEL', 'GOOGLE_SHEET')),
  source_name text not null check (length(source_name) <= 300),
  -- Counts, tabs read, rows skipped with the reason.
  summary jsonb not null default '{}'::jsonb check (jsonb_typeof(summary) = 'object'),
  -- [{ "key", "kinds": ["NEW"|"PRICE"|"SEATS"|"TIME"|"REOPEN"|"MISSING"], "row": {...}, "before": {...}, "warnings": [] }]
  changes jsonb not null default '[]'::jsonb check (jsonb_typeof(changes) = 'array' and jsonb_array_length(changes) <= 5000),
  status text not null default 'PENDING' check (status in ('PENDING', 'APPLIED', 'DISCARDED')),
  applied_keys text[],
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  applied_by uuid references auth.users(id),
  applied_at timestamptz
);
create index if not exists combo_imports_combo_idx on combo_imports(combo_id, created_at desc);

-- Applies the ticked changes in ONE transaction: all of them or none. Runs with
-- the caller's own rights, so RLS (policies/0038) still decides who may do it.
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
      on conflict (departure_id) do update set seats_left = excluded.seats_left, updated_at = now();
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
  update combos set seats_checked_at = imp.created_at where id = imp.combo_id;
  if not found then
    raise exception 'Missing permission: combo.manage' using errcode = '42501';
  end if;
  return n;
end;
$$;
revoke execute on function apply_combo_import(uuid, text[]) from public, anon;
grant execute on function apply_combo_import(uuid, text[]) to authenticated;
