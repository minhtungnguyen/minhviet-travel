-- travel_company_roles.test.sql
-- Tests for seeds/0031_travel_company_roles.sql (bước R1, thiết kế vai trò
-- 07/12/2026). Run with database/tests/run.sh only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create or replace function pg_temp.holders(perm text) returns text[] language sql as $$
  select coalesce(array_agg(r.key order by r.key), '{}')
  from role_permissions rp
  join roles r on r.id = rp.role_id
  join permissions p on p.id = rp.permission_id
  where p.key = perm;
$$;

create or replace function pg_temp.expect(label text, got text[], want text[]) returns void language plpgsql as $$
begin
  if got is distinct from want then
    raise exception 'FAIL %: got %, want %', label, got, want;
  end if;
end $$;

-- 1. Catalog: 18 roles, the 8 old keys kept, Vietnamese names.
do $$
declare n int; nm text;
begin
  select count(*) into n from roles where key = any(array[
    'SUPER_ADMIN','ADMIN','MANAGER','SALES','BOOKING','OPERATION','MARKETING','VIEWER',
    'CEO','SALES_MANAGER','CUSTOMER_CARE','OPS_MANAGER','PRODUCT','TOUR_GUIDE',
    'CHIEF_ACCOUNTANT','ACCOUNTANT','CONTENT_EDITOR','CONTENT_WRITER']);
  if n <> 18 then raise exception 'FAIL expected 18 roles, got %', n; end if;
  select name into nm from roles where key = 'MANAGER';
  if nm <> 'Giám đốc điều hành' then raise exception 'FAIL MANAGER name is %', nm; end if;
  select count(*) into n from roles where key in ('SUPER_ADMIN', 'ADMIN') and not is_system;
  if n <> 0 then raise exception 'FAIL system flag lost'; end if;
end $$;

-- 2. Sensitive permissions go only where the design says.
select pg_temp.expect('finance.cost.read', pg_temp.holders('finance.cost.read'),
  array['ACCOUNTANT','CEO','CHIEF_ACCOUNTANT','MANAGER','OPS_MANAGER','PRODUCT','SUPER_ADMIN']);
select pg_temp.expect('finance.cost.update', pg_temp.holders('finance.cost.update'),
  array['ACCOUNTANT','CHIEF_ACCOUNTANT','OPS_MANAGER','PRODUCT','SUPER_ADMIN']);
select pg_temp.expect('quote.discount.approve', pg_temp.holders('quote.discount.approve'),
  array['CEO','MANAGER','SALES_MANAGER','SUPER_ADMIN']);
select pg_temp.expect('customer.export', pg_temp.holders('customer.export'), array['CEO','SUPER_ADMIN']);
select pg_temp.expect('campaign.send', pg_temp.holders('campaign.send'), array['CEO','SUPER_ADMIN']);
select pg_temp.expect('integration.manage', pg_temp.holders('integration.manage'), array['SUPER_ADMIN']);
select pg_temp.expect('role.manage', pg_temp.holders('role.manage'), array['SUPER_ADMIN']);
select pg_temp.expect('user.manage', pg_temp.holders('user.manage'), array['ADMIN','SUPER_ADMIN']);
select pg_temp.expect('forms.submission.read', pg_temp.holders('forms.submission.read'),
  array['ADMIN','CEO','MANAGER','OPS_MANAGER','SALES','SALES_MANAGER','SUPER_ADMIN']);
select pg_temp.expect('content.article.publish', pg_temp.holders('content.article.publish'),
  array['ADMIN','CEO','CONTENT_EDITOR','MANAGER','SUPER_ADMIN']);

-- 3. SUPER_ADMIN holds every permission; nobody else holds a delete key it
--    did not hold before (only ADMIN/SUPER_ADMIN/MANAGER from older seeds).
do $$
declare missing int; extra text[];
begin
  select count(*) into missing from permissions p
  where not exists (select 1 from role_permissions rp join roles r on r.id = rp.role_id
                    where r.key = 'SUPER_ADMIN' and rp.permission_id = p.id);
  if missing <> 0 then raise exception 'FAIL SUPER_ADMIN misses % permissions', missing; end if;

  select array_agg(distinct r.key order by r.key) into extra
  from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
  where p.key like '%.delete' and r.key not in ('SUPER_ADMIN', 'ADMIN', 'MANAGER');
  if extra is not null then raise exception 'FAIL new roles got delete keys: %', extra; end if;
end $$;

-- 4. Through RLS's own predicate, as a signed-in user.
insert into auth.users (id, email) values
  ('33333333-3333-4333-8333-000000000001', 'ceo@test.local'),
  ('33333333-3333-4333-8333-000000000002', 'writer@test.local'),
  ('33333333-3333-4333-8333-000000000003', 'booker@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('33333333-3333-4333-8333-000000000001', 'CEO', 'ACTIVE'),
  ('33333333-3333-4333-8333-000000000002', 'WRITER', 'ACTIVE'),
  ('33333333-3333-4333-8333-000000000003', 'BOOKER', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '33333333-3333-4333-8333-000000000001'::uuid, id from roles where key = 'CEO' union all
select '33333333-3333-4333-8333-000000000002'::uuid, id from roles where key = 'CONTENT_WRITER' union all
select '33333333-3333-4333-8333-000000000003'::uuid, id from roles where key in ('BOOKING', 'SALES');

create or replace function pg_temp.can(uid text, perm text) returns boolean language plpgsql as $$
declare ok boolean;
begin
  perform set_config('request.jwt.claim.sub', uid, true);
  set local role authenticated;
  ok := auth_has_permission(perm);
  reset role;
  return ok;
end $$;

do $$
begin
  if not pg_temp.can('33333333-3333-4333-8333-000000000001', 'forms.submission.read') then raise exception 'FAIL CEO cannot read leads'; end if;
  if not pg_temp.can('33333333-3333-4333-8333-000000000001', 'customer.export') then raise exception 'FAIL CEO cannot export'; end if;
  if pg_temp.can('33333333-3333-4333-8333-000000000001', 'role.manage') then raise exception 'FAIL CEO alone can edit roles'; end if;
  if pg_temp.can('33333333-3333-4333-8333-000000000001', 'integration.manage') then raise exception 'FAIL CEO alone manages integrations'; end if;
  if not pg_temp.can('33333333-3333-4333-8333-000000000002', 'content.article.create') then raise exception 'FAIL writer cannot draft'; end if;
  if pg_temp.can('33333333-3333-4333-8333-000000000002', 'content.article.publish') then raise exception 'FAIL writer can publish'; end if;
  if pg_temp.can('33333333-3333-4333-8333-000000000002', 'content.article.review') then raise exception 'FAIL writer can approve'; end if;
  -- Booker who also sells: union of both roles.
  if not pg_temp.can('33333333-3333-4333-8333-000000000003', 'forms.submission.read') then raise exception 'FAIL booker+sales cannot read leads'; end if;
  if not pg_temp.can('33333333-3333-4333-8333-000000000003', 'attraction_ticket.booking.read') then raise exception 'FAIL booker cannot read bookings'; end if;
  if pg_temp.can('33333333-3333-4333-8333-000000000003', 'finance.cost.read') then raise exception 'FAIL booker sees cost before R5 scope'; end if;
end $$;

-- 5. Who can hand out which role (policies/0007 rule R2: you can only grant a
--    role whose permissions you hold). ADMIN lacks the sensitive keys, so
--    roles carrying them (CEO, MANAGER, SALES_MANAGER, OPS_MANAGER, PRODUCT,
--    kế toán) are granted by a SUPER_ADMIN only.
insert into auth.users (id, email) values
  ('33333333-3333-4333-8333-000000000010', 'admin@test.local'),
  ('33333333-3333-4333-8333-000000000011', 'sa@test.local'),
  ('33333333-3333-4333-8333-000000000012', 'newbie@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('33333333-3333-4333-8333-000000000010', 'ADMIN', 'ACTIVE'),
  ('33333333-3333-4333-8333-000000000011', 'SA', 'ACTIVE'),
  ('33333333-3333-4333-8333-000000000012', 'NEW', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '33333333-3333-4333-8333-000000000010'::uuid, id from roles where key = 'ADMIN' union all
select '33333333-3333-4333-8333-000000000011'::uuid, id from roles where key = 'SUPER_ADMIN';

create or replace function pg_temp.grant_ok(uid text, role_key text) returns boolean language plpgsql as $$
declare ok boolean := true;
begin
  begin
    perform set_config('request.jwt.claim.sub', uid, true);
    set local role authenticated;
    execute format($f$insert into user_roles (user_profile_id, role_id, created_by)
      select '33333333-3333-4333-8333-000000000012', id, %L::uuid from roles where key = %L$f$, uid, role_key);
    reset role;
    raise exception 'rollback-ok';
  exception when others then
    reset role;
    ok := sqlerrm = 'rollback-ok';
  end;
  return ok;
end $$;

do $$
declare k text;
begin
  foreach k in array array['SALES','OPERATION','MARKETING','VIEWER','CUSTOMER_CARE','TOUR_GUIDE','CONTENT_EDITOR','CONTENT_WRITER'] loop
    if not pg_temp.grant_ok('33333333-3333-4333-8333-000000000010', k) then raise exception 'FAIL ADMIN cannot grant %', k; end if;
  end loop;
  -- BOOKING holds supplier.rates.read (seeds/0054, giá TA) which ADMIN lacks: only SUPER_ADMIN grants it.
  foreach k in array array['CEO','MANAGER','SALES_MANAGER','OPS_MANAGER','PRODUCT','CHIEF_ACCOUNTANT','ACCOUNTANT','BOOKING','SUPER_ADMIN'] loop
    if pg_temp.grant_ok('33333333-3333-4333-8333-000000000010', k) then raise exception 'FAIL ADMIN can grant %', k; end if;
    if k <> 'SUPER_ADMIN' and not pg_temp.grant_ok('33333333-3333-4333-8333-000000000011', k) then raise exception 'FAIL SUPER_ADMIN cannot grant %', k; end if;
  end loop;
end $$;

\echo 'travel_company_roles: OK'
