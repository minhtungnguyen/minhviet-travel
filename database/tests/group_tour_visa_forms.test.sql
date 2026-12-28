-- group_tour_visa_forms.test.sql
-- Tests for migrations/0053_group_tour_visa_forms.sql + policies/0035.
-- Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into group_tours (id, website_id, market, slug, name, summary, duration_days, duration_nights, region, status,
  visa_info, passport_sample, download_forms) values
  ('53000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'hk-visa-gia', 'Hồng Kông giả',
   'Tóm tắt', 4, 3, 'Hồng Kông', 'PUBLISHED', 'Hộ chiếu còn hạn 6 tháng. Miễn visa 14 ngày.',
   '{"src":"https://x.supabase.co/storage/v1/object/public/media-public/a.jpg","alt":"Mẫu hộ chiếu"}',
   '[{"kind":"FORM","label":"Tờ khai","url":"https://x.supabase.co/storage/v1/object/public/media-public/f.pdf","fileName":"f.docx","mime":"application/vnd.openxmlformats-officedocument.wordprocessingml.document","sizeBytes":20000}]'),
  ('53000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'hk-visa-nhap', 'Nháp giả',
   'Tóm tắt', 4, 3, 'Hồng Kông', 'DRAFT', 'Bí mật nháp', null, '[]');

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

-- Constraints (as postgres)
select from pg_temp.check_sql('form from another site refused', 'postgres', null,
  $q$update group_tours set download_forms = '[{"kind":"GUIDE","label":"X","url":"https://evil.example/f.pdf","fileName":"f.pdf","mime":"application/pdf","sizeBytes":100}]' where id = '53000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('form over 10 MB refused', 'postgres', null,
  $q$update group_tours set download_forms = '[{"kind":"GUIDE","label":"X","url":"https://x.supabase.co/storage/v1/object/public/media-public/f.pdf","fileName":"f.pdf","mime":"application/pdf","sizeBytes":10485761}]' where id = '53000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('exe file refused', 'postgres', null,
  $q$update group_tours set download_forms = '[{"kind":"GUIDE","label":"X","url":"https://x.supabase.co/storage/v1/object/public/media-public/f.exe","fileName":"f.exe","mime":"application/x-msdownload","sizeBytes":100}]' where id = '53000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('Word file accepted', 'postgres', null,
  $q$update group_tours set download_forms = '[{"kind":"FORM","label":"Tờ khai","url":"https://x.supabase.co/storage/v1/object/public/media-public/f.docx","fileName":"f.docx","mime":"application/vnd.openxmlformats-officedocument.wordprocessingml.document","sizeBytes":5000}]' where id = '53000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('more than 10 forms refused', 'postgres', null,
  $q$update group_tours set download_forms = (select jsonb_agg('{"kind":"GUIDE","label":"X","url":"https://x.supabase.co/storage/v1/object/public/media-public/f.pdf","fileName":"f.pdf","mime":"application/pdf","sizeBytes":100}'::jsonb) from generate_series(1, 11)) where id = '53000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('passport sample without src refused', 'postgres', null,
  $q$update group_tours set passport_sample = '{"alt":"x"}' where id = '53000000-0000-4000-8000-000000000001'$q$, false);

select from pg_temp.check_sql('PDF tờ khai (FORM) refused: must be Word', 'postgres', null,
  $q$update group_tours set download_forms = '[{"kind":"FORM","label":"Tờ khai visa đoàn","url":"https://x.supabase.co/storage/v1/object/public/media-public/f.pdf","fileName":"f.pdf","mime":"application/pdf","sizeBytes":100}]' where id = '53000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('PDF guide accepted', 'postgres', null,
  $q$update group_tours set download_forms = '[{"kind":"GUIDE","label":"Hướng dẫn","url":"https://x.supabase.co/storage/v1/object/public/media-public/f.pdf","fileName":"f.pdf","mime":"application/pdf","sizeBytes":100}]' where id = '53000000-0000-4000-8000-000000000001'$q$, true);
-- /kho-anh/ (R2, migration 0076)
select from pg_temp.check_sql('Library address on our own site accepted', 'postgres', null,
  $q$update group_tours set passport_sample = '{"src":"/kho-anh/a-1.jpg","alt":"x"}', download_forms = '[{"kind":"GUIDE","label":"X","url":"/kho-anh/f-1.pdf","fileName":"f.pdf","mime":"application/pdf","sizeBytes":100}]' where id = '53000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('other site paths refused', 'postgres', null,
  $q$update group_tours set passport_sample = '{"src":"/kho-anh/../admin","alt":"x"}' where id = '53000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('javascript URL refused', 'postgres', null,
  $q$update group_tours set download_forms = '[{"kind":"GUIDE","label":"X","url":"javascript:alert(1)//storage/v1/object/public/media-public/a","fileName":"a.pdf","mime":"application/pdf","sizeBytes":100}]' where id = '53000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('passport sample from another site refused', 'postgres', null,
  $q$update group_tours set passport_sample = '{"src":"https://evil.example/a.jpg","alt":"x"}' where id = '53000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('validator not callable by anon', 'anon', null, $q$select group_tour_download_forms_valid('[]')$q$, false);

-- Public read
select from pg_temp.check_sql('anon reads visa of a published tour', 'anon', null,
  $q$select visa_info, passport_sample, download_forms from group_tours where id = '53000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('anon does not see a draft tour visa', 'anon', null,
  $q$select visa_info from group_tours where id = '53000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('anon cannot write visa', 'anon', null,
  $q$update group_tours set visa_info = 'x' where id = '53000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('anon cannot read the supplier', 'anon', null,
  $q$select supplier_id from group_tours where id = '53000000-0000-4000-8000-000000000001'$q$, false);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'group tour visa/forms tests failed'; end if;
end $$;
