-- work_items.test.sql
-- RLS tests for migrations/0082_work_items.sql + policies/0056: a sale sees
-- only their own promises, cannot hand them out, cannot rewrite the quote;
-- open rows follow their lead. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('77777777-7777-4777-8777-000000000001', 'admin-w@test.local'), ('77777777-7777-4777-8777-000000000002', 'sale1-w@test.local'), ('77777777-7777-4777-8777-000000000003', 'sale2-w@test.local'),
  ('77777777-7777-4777-8777-000000000004', 'truongphong-w@test.local'), ('77777777-7777-4777-8777-000000000005', 'mkt-w@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('77777777-7777-4777-8777-000000000001', 'Quản trị', 'ACTIVE'), ('77777777-7777-4777-8777-000000000002', 'Sale Một', 'ACTIVE'), ('77777777-7777-4777-8777-000000000003', 'Sale Hai', 'ACTIVE'),
  ('77777777-7777-4777-8777-000000000004', 'Trưởng phòng', 'ACTIVE'), ('77777777-7777-4777-8777-000000000005', 'Marketing', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '77777777-7777-4777-8777-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '77777777-7777-4777-8777-000000000002'::uuid, id from roles where key = 'SALES' union all
select '77777777-7777-4777-8777-000000000003'::uuid, id from roles where key = 'SALES' union all
select '77777777-7777-4777-8777-000000000004'::uuid, id from roles where key = 'SALES_MANAGER' union all
select '77777777-7777-4777-8777-000000000005'::uuid, id from roles where key = 'MARKETING';
insert into user_website_access (user_profile_id, website_id, status)
select id, '00000000-0000-4000-8000-000000000003', 'ACTIVE' from user_profiles where id::text like '77777777-%' on conflict do nothing;
insert into departments (id, organization_id, name, code) values
  ('d2000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Phòng A', 'WA');
insert into employee_profiles (user_profile_id, department_id, employee_code) values
  ('77777777-7777-4777-8777-000000000004', 'd2000000-0000-4000-8000-000000000001', 'W-M'), ('77777777-7777-4777-8777-000000000002', 'd2000000-0000-4000-8000-000000000001', 'W-1');

insert into form_submissions (id, organization_id, website_id, form_id, submission_type, full_name, phone, assigned_to) values
  ('e2000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Giả A', '0900000201', '77777777-7777-4777-8777-000000000002'),
  ('e2000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Giả B', '0900000202', '77777777-7777-4777-8777-000000000003');
insert into work_items (id, website_id, title, quote, submission_id, assigned_to, created_by, source) values
  ('a2000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'Gửi báo giá Sapa', 'Mai em gửi báo giá', 'e2000000-0000-4000-8000-000000000001', '77777777-7777-4777-8777-000000000002', '77777777-7777-4777-8777-000000000002', 'manual'),
  ('a2000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'Gửi mẫu visa', null, 'e2000000-0000-4000-8000-000000000002', '77777777-7777-4777-8777-000000000003', '77777777-7777-4777-8777-000000000003', 'manual'),
  ('a2000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'Giữ 2 phòng', null, null, '77777777-7777-4777-8777-000000000002', '77777777-7777-4777-8777-000000000001', 'zalo_group'),
  ('a2000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', 'Khách hỏi tour mới', null, null, null, null, 'zalo_group'),
  ('a2000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000003', 'Hỏi lại số ghế', null, 'e2000000-0000-4000-8000-000000000001', null, '77777777-7777-4777-8777-000000000001', 'manual');
insert into work_items (id, website_id, title, submission_id, assigned_to, status) values
  ('a2000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000003', 'Đã gửi ảnh phòng', 'e2000000-0000-4000-8000-000000000001', '77777777-7777-4777-8777-000000000002', 'done');

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated;

create or replace function pg_temp.check_sql(label text, role_name text, uid text, sql text, expect_ok boolean)
returns void language plpgsql as $$
declare n bigint; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
    execute format('set local role %I', role_name);
    execute sql;
    get diagnostics n = row_count;
    reset role;
    raise exception 'rollback-ok';
  exception when others then
    reset role;
    if sqlerrm <> 'rollback-ok' then err := sqlerrm; end if;
  end;
  insert into results values (label, (err is null and n > 0) = expect_ok, coalesce(err, 'ok rows=' || n));
end $$;

create or replace function pg_temp.check_after(label text, uid text, upd text, probe text)
returns void language plpgsql as $$
declare ok boolean; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', uid, true);
    set local role authenticated;
    execute upd;
    reset role;
    execute probe into ok;
    raise exception 'rollback-ok';
  exception when others then
    reset role;
    if sqlerrm <> 'rollback-ok' then err := sqlerrm; end if;
  end;
  insert into results values (label, err is null and coalesce(ok, false), coalesce(err, 'probe=' || coalesce(ok::text, 'null')));
end $$;

-- Read
select from pg_temp.check_sql('sale 1 reads own promise', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$select id from work_items where id = 'a2000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('sale 1 cannot read sale 2 promise', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$select id from work_items where id = 'a2000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('sale 1 reads an item given to them without a lead', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$select id from work_items where id = 'a2000000-0000-4000-8000-000000000003'$q$, true);
select from pg_temp.check_sql('sale 1 does not see an unassigned item without a lead', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$select id from work_items where id = 'a2000000-0000-4000-8000-000000000004'$q$, false);
select from pg_temp.check_sql('sale 1 sees an unassigned item of their own lead', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$select id from work_items where id = 'a2000000-0000-4000-8000-000000000005'$q$, true);
select from pg_temp.check_sql('admin reads everything', 'authenticated', '77777777-7777-4777-8777-000000000001',
  $q$select id from work_items where id = 'a2000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('admin reads the unassigned item', 'authenticated', '77777777-7777-4777-8777-000000000001',
  $q$select id from work_items where id = 'a2000000-0000-4000-8000-000000000004'$q$, true);
select from pg_temp.check_sql('team manager reads an item of their department', 'authenticated', '77777777-7777-4777-8777-000000000004',
  $q$select id from work_items where id = 'a2000000-0000-4000-8000-000000000003'$q$, true);
select from pg_temp.check_sql('team manager cannot read another department', 'authenticated', '77777777-7777-4777-8777-000000000004',
  $q$select id from work_items where id = 'a2000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('marketing reads nothing', 'authenticated', '77777777-7777-4777-8777-000000000005',
  $q$select id from work_items$q$, false);
select from pg_temp.check_sql('anon reads nothing', 'anon', null,
  $q$select id from work_items$q$, false);

-- Write
select from pg_temp.check_sql('sale 1 writes a promise on own lead', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$insert into work_items (website_id, title, submission_id, assigned_to) values ('00000000-0000-4000-8000-000000000003', 'Việc thử', 'e2000000-0000-4000-8000-000000000001', '77777777-7777-4777-8777-000000000002')$q$, true);
select from pg_temp.check_sql('sale 1 writes one without a lead', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$insert into work_items (website_id, title, assigned_to) values ('00000000-0000-4000-8000-000000000003', 'Việc thử', '77777777-7777-4777-8777-000000000002')$q$, true);
select from pg_temp.check_sql('sale 1 cannot attach to sale 2 lead', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$insert into work_items (website_id, title, submission_id, assigned_to) values ('00000000-0000-4000-8000-000000000003', 'Việc thử', 'e2000000-0000-4000-8000-000000000002', '77777777-7777-4777-8777-000000000002')$q$, false);
select from pg_temp.check_sql('sale 1 cannot give a new item to sale 2', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$insert into work_items (website_id, title, assigned_to) values ('00000000-0000-4000-8000-000000000003', 'Việc thử', '77777777-7777-4777-8777-000000000003')$q$, false);
select from pg_temp.check_sql('admin gives a new item to sale 2', 'authenticated', '77777777-7777-4777-8777-000000000001',
  $q$insert into work_items (website_id, title, assigned_to) values ('00000000-0000-4000-8000-000000000003', 'Việc thử', '77777777-7777-4777-8777-000000000003')$q$, true);
select from pg_temp.check_sql('staff cannot fake a machine-recorded row', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$insert into work_items (website_id, title, source) values ('00000000-0000-4000-8000-000000000003', 'Việc thử', 'zalo_group')$q$, false);
select from pg_temp.check_sql('staff cannot write as someone else', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$insert into work_items (website_id, title, created_by) values ('00000000-0000-4000-8000-000000000003', 'Việc thử', '77777777-7777-4777-8777-000000000001')$q$, false);
select from pg_temp.check_sql('marketing cannot write', 'authenticated', '77777777-7777-4777-8777-000000000005',
  $q$insert into work_items (website_id, title) values ('00000000-0000-4000-8000-000000000003', 'Việc thử')$q$, false);
select from pg_temp.check_sql('empty title refused', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$insert into work_items (website_id, title) values ('00000000-0000-4000-8000-000000000003', '  ')$q$, false);
select from pg_temp.check_sql('unknown kind refused', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$insert into work_items (website_id, title, kind) values ('00000000-0000-4000-8000-000000000003', 'Việc thử', 'x')$q$, false);
select from pg_temp.check_sql('sale 1 takes an unassigned item they can see', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$update work_items set assigned_to = '77777777-7777-4777-8777-000000000002' where id = 'a2000000-0000-4000-8000-000000000005'$q$, true);
select from pg_temp.check_sql('sale 1 cannot hand own item to sale 2', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$update work_items set assigned_to = '77777777-7777-4777-8777-000000000003' where id = 'a2000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('sale 1 cannot drop own item', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$update work_items set assigned_to = null where id = 'a2000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('sale 1 cannot close sale 2 item', 'authenticated', '77777777-7777-4777-8777-000000000002',
  $q$update work_items set status = 'done' where id = 'a2000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('nobody rewrites the quote', 'authenticated', '77777777-7777-4777-8777-000000000001',
  $q$update work_items set quote = 'khác' where id = 'a2000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('nobody moves an item to another lead', 'authenticated', '77777777-7777-4777-8777-000000000001',
  $q$update work_items set submission_id = 'e2000000-0000-4000-8000-000000000002' where id = 'a2000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('nobody deletes', 'authenticated', '77777777-7777-4777-8777-000000000001',
  $q$delete from work_items where id = 'a2000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_after('closing stamps who and when', '77777777-7777-4777-8777-000000000002',
  $q$update work_items set status = 'done' where id = 'a2000000-0000-4000-8000-000000000001'$q$,
  $q$select closed_at is not null and closed_by = '77777777-7777-4777-8777-000000000002' from work_items where id = 'a2000000-0000-4000-8000-000000000001'$q$);
select from pg_temp.check_after('writer defaults to the caller', '77777777-7777-4777-8777-000000000002',
  $q$insert into work_items (website_id, title, assigned_to) values ('00000000-0000-4000-8000-000000000003', 'Việc thử', '77777777-7777-4777-8777-000000000002')$q$,
  $q$select count(*) = 1 from work_items where title = 'Việc thử' and created_by = '77777777-7777-4777-8777-000000000002'$q$);

-- Follow the lead
select from pg_temp.check_after('open items follow the lead to the new person', '77777777-7777-4777-8777-000000000001',
  $q$update form_submissions set assigned_to = '77777777-7777-4777-8777-000000000003' where id = 'e2000000-0000-4000-8000-000000000001'$q$,
  $q$select bool_and(assigned_to = '77777777-7777-4777-8777-000000000003') from work_items where id = 'a2000000-0000-4000-8000-000000000001'$q$);
select from pg_temp.check_after('items of someone else on the lead stay', '77777777-7777-4777-8777-000000000001',
  $q$update form_submissions set assigned_to = '77777777-7777-4777-8777-000000000003' where id = 'e2000000-0000-4000-8000-000000000001'$q$,
  $q$select assigned_to is null from work_items where id = 'a2000000-0000-4000-8000-000000000005'$q$);
select from pg_temp.check_after('closed items stay with who did them', '77777777-7777-4777-8777-000000000001',
  $q$update form_submissions set assigned_to = '77777777-7777-4777-8777-000000000003' where id = 'e2000000-0000-4000-8000-000000000001'$q$,
  $q$select assigned_to = '77777777-7777-4777-8777-000000000002' from work_items where id = 'a2000000-0000-4000-8000-000000000006'$q$);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'work_items: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'work_items: OK'
