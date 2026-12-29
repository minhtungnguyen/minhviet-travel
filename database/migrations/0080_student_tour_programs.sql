-- 0080_student_tour_programs.sql
-- Purpose: "Chương trình mẫu" of Tour học sinh, sinh viên get their own table
-- (owner "OK tour học sinh" 30/12/2026). Until now all of them sat in one CMS
-- block, so publishing one meant publishing every pending change, and AI
-- Import could not add one draft.
--
-- Same columns and same rules as custom_tour_programs (0078), so the trigger
-- function of 0078 is used again:
--   content       what visitors read (null = never published)
--   draft         what staff edit; "Đăng" copies it to content
--   client_name   the real school, staff only, never sent to the website
--   draft_version goes up with every saved draft
--
-- The JSON shape is studentProgramContentSchema in lib/student-tours/student-tours-content.ts.
-- Additive only. RLS in policies/0055. The programmes on the web now are
-- copied in with a button in Admin → Tour học sinh, sinh viên; until then the
-- website keeps reading them from the CMS page.
--
-- Rollback (policies/0055 rollback first, then):
--   drop table if exists student_tour_programs;

create table if not exists student_tour_programs (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 160 and slug <> 'new'),
  position integer not null default 0,
  is_visible boolean not null default false,
  is_featured boolean not null default false,
  content jsonb check (content is null or jsonb_typeof(content) = 'object'),
  draft jsonb not null check (jsonb_typeof(draft) = 'object'),
  draft_version integer not null default 1,
  client_name text check (client_name is null or length(client_name) <= 200),
  published_at timestamptz,
  published_by uuid references user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid references user_profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references user_profiles(id) on delete set null,
  deleted_at timestamptz,
  constraint student_tour_programs_visible_needs_content check (not is_visible or content is not null)
);

comment on table student_tour_programs is 'Chương trình mẫu Tour học sinh, sinh viên: draft for staff, content for visitors, one row per programme.';
comment on column student_tour_programs.client_name is 'Tên trường, đoàn thật, chỉ nhân viên xem. Không cấp quyền đọc cho anon.';

create unique index if not exists student_tour_programs_slug_key
  on student_tour_programs(website_id, slug) where deleted_at is null;
create index if not exists student_tour_programs_list_idx
  on student_tour_programs(website_id, position) where deleted_at is null;

drop trigger if exists student_tour_programs_touch on student_tour_programs;
create trigger student_tour_programs_touch before insert or update on student_tour_programs
  for each row execute function custom_tour_programs_touch();
