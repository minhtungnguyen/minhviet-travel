-- 0033_manual_entry_form.sql
-- The 'manual-entry' form (migrations/0037) for every website. The migration
-- inserts it on an existing database; on a fresh environment websites are
-- seeded after the migrations, so this seed adds it. Idempotent.
-- Rollback: delete from forms where key = 'manual-entry' (only if no lead uses it).

insert into forms (website_id, key, name, status)
select w.id, 'manual-entry', 'Nhập tay từ chat cá nhân', 'ACTIVE'
from websites w
where not exists (select 1 from forms f where f.website_id = w.id and lower(f.key) = 'manual-entry');
