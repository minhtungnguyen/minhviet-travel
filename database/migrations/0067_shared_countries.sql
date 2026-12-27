-- 0067_shared_countries.sql
-- Purpose (owner 27/12/2026: "dùng chung một danh sách các nước cho cả hệ
-- thống"): the existing `countries` table (0003, key = ISO 3166-1 alpha-2)
-- becomes the one list every module picks from.
--   1. countries: Vietnamese name, code used inside tour codes
--      (MV_<NCC>_<tour_code>_<số>), other names staff and suppliers write.
--   2. One name or other name belongs to one country only. A renamed country
--      keeps its old name as "other name".
--   3. group_tours.countries of INTERNATIONAL tours always holds the shared
--      name: "Hong Kong" is stored as "Hồng Kông" whichever way the tour came in
--      (form, AI import, JSON import), and a rename reaches every tour. Domestic
--      tours keep provinces there and are left alone.
--
-- Tour codes already given (group_tours.internal_code) never change here.
-- Data in seeds/0073. No new policy: countries is world-readable and writable
-- with master_data.manage (policies/0003).
--
-- Rollback:
--   drop trigger if exists group_tours_shared_countries on group_tours;
--   drop trigger if exists countries_sync_tours on countries;
--   drop trigger if exists countries_check_names on countries;
--   drop function if exists group_tours_shared_countries();
--   drop function if exists countries_sync_tours();
--   drop function if exists countries_check_names();
--   drop function if exists shared_country_names(text[]);
--   drop function if exists country_name_key(text);
--   delete from countries c where code <> 'VN'
--     and not exists (select 1 from destinations d where d.country_code = c.code)
--     and not exists (select 1 from provinces p where p.country_code = c.code)
--     and not exists (select 1 from organizations o where o.country_code = c.code)
--     and not exists (select 1 from offices o where o.country_code = c.code);
--   alter table countries drop column if exists name_vi, drop column if exists tour_code, drop column if exists aliases;

alter table countries
  add column if not exists name_vi text,
  add column if not exists tour_code text,
  add column if not exists aliases text[] not null default '{}';

alter table countries
  drop constraint if exists countries_name_vi_length,
  -- No comma: tours write several countries on one line, separated by commas.
  add constraint countries_name_vi_length check (name_vi is null or (length(btrim(name_vi)) between 1 and 80 and name_vi !~ ',')),
  drop constraint if exists countries_tour_code_format,
  -- MV is the prefix of every tour code. Several countries may share a code (Châu Âu = CA).
  add constraint countries_tour_code_format check (tour_code is null or (tour_code ~ '^[A-Z]{2,3}$' and tour_code <> 'MV')),
  drop constraint if exists countries_aliases_count,
  add constraint countries_aliases_count check (cardinality(aliases) <= 30);

comment on column countries.name_vi is 'Tên dùng chung trong Admin và ngoài web.';
comment on column countries.tour_code is 'Mã nước trong mã tour MV_<NCC>_<mã nước>_<số>. Đổi ở đây chỉ áp dụng cho mã tạo sau.';
comment on column countries.aliases is 'Tên gọi khác, tự đổi về name_vi khi lưu tour ghép quốc tế.';

create or replace function country_name_key(value text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(btrim(normalize(value, NFC)), '\s+', ' ', 'g'))
$$;

create or replace function shared_country_names(names text[]) returns text[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(name order by first_pos), '{}')
  from (
    select name, min(pos) as first_pos
    from (
      select coalesce(
        (select c.name_vi from public.countries c
          where c.name_vi is not null
            and public.country_name_key(n.value) in (
              select public.country_name_key(x) from unnest(c.aliases || c.name_vi || c.name) x)
          limit 1),
        n.value) as name, n.pos
      from unnest(names) with ordinality as n(value, pos)
    ) mapped
    group by name
  ) uniq
$$;

create or replace function countries_check_names() returns trigger
language plpgsql set search_path = '' as $$
declare
  taken text;
begin
  if tg_op = 'UPDATE' and old.name_vi is not null and new.name_vi is distinct from old.name_vi
     and not (old.name_vi = any(new.aliases)) then
    new.aliases := new.aliases || old.name_vi;
  end if;
  new.aliases := coalesce((
    select array_agg(a order by p) from (
      select distinct on (public.country_name_key(x)) btrim(x) as a, p
      from unnest(new.aliases) with ordinality as t(x, p)
      where btrim(x) <> '' and public.country_name_key(x) is distinct from public.country_name_key(new.name_vi)
      order by public.country_name_key(x), p) d), '{}');
  select c.name_vi into taken
  from public.countries c
  where c.code <> new.code and c.name_vi is not null and exists (
    select 1 from unnest(c.aliases || c.name_vi || c.name) x
    join unnest(new.aliases || new.name_vi || new.name) y on public.country_name_key(x) = public.country_name_key(y))
  limit 1;
  if taken is not null then
    raise exception 'Tên hoặc tên gọi khác đã thuộc nước %', taken using errcode = '23505';
  end if;
  return new;
end $$;

drop trigger if exists countries_check_names on countries;
create trigger countries_check_names before insert or update of name, name_vi, aliases on countries
  for each row execute function countries_check_names();

create or replace function group_tours_shared_countries() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.market = 'INTERNATIONAL' then
    new.countries := public.shared_country_names(new.countries);
  end if;
  return new;
end $$;

drop trigger if exists group_tours_shared_countries on group_tours;
create trigger group_tours_shared_countries before insert or update of countries, market on group_tours
  for each row execute function group_tours_shared_countries();

-- Definer: whoever may edit the shared list may not hold group_tour.publish,
-- yet every tour must follow. It only ever rewrites names of the same country.
create or replace function countries_sync_tours() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.group_tours g set countries = public.shared_country_names(g.countries)
  where g.market = 'INTERNATIONAL'
    and exists (select 1 from unnest(g.countries) t
      join unnest(new.aliases || new.name) a on public.country_name_key(a) = public.country_name_key(t))
    and public.shared_country_names(g.countries) is distinct from g.countries;
  return null;
end $$;

drop trigger if exists countries_sync_tours on countries;
create trigger countries_sync_tours after insert or update of name_vi, aliases on countries
  for each row when (new.name_vi is not null) execute function countries_sync_tours();

revoke execute on function countries_sync_tours() from public, anon, authenticated;
