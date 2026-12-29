-- 0078_custom_tour_programs.sql
-- Purpose: "Chương trình mẫu" of Tour thiết kế riêng get their own table (owner chose
-- "Duyệt, tách bảng riêng" 29/12/2026). Until now all of them sat in one CMS
-- block, so publishing one meant publishing every pending change.
--
--   content       what visitors read (null = never published)
--   draft         what staff edit; "Đăng" copies it to content
--   client_name   the real customer, staff only, never sent to the website
--   draft_version goes up with every saved draft: a stale form cannot
--                 overwrite a colleague's edit
--
-- The JSON shape is programContentSchema in lib/custom-tour/sample-programs-content.ts.
-- Additive only. RLS in policies/0054, the 21 current programmes in seeds/0076.
--
-- Rollback (policies/0054 rollback first, then):
--   drop table if exists custom_tour_programs;
--   drop function if exists custom_tour_programs_touch();

create table if not exists custom_tour_programs (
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
  constraint custom_tour_programs_visible_needs_content check (not is_visible or content is not null)
);

comment on table custom_tour_programs is 'Chương trình mẫu Tour thiết kế riêng: draft for staff, content for visitors, one row per programme.';
comment on column custom_tour_programs.client_name is 'Tên khách thật, chỉ nhân viên xem. Không cấp quyền đọc cho anon.';

create unique index if not exists custom_tour_programs_slug_key
  on custom_tour_programs(website_id, slug) where deleted_at is null;
create index if not exists custom_tour_programs_list_idx
  on custom_tour_programs(website_id, position) where deleted_at is null;

create or replace function custom_tour_programs_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.draft_version := 1;
    if auth.uid() is not null then
      new.created_by := auth.uid();
      new.updated_by := auth.uid();
    end if;
    if new.content is not null and new.published_at is null then
      new.published_at := now();
      new.published_by := auth.uid();
    end if;
    return new;
  end if;
  new.updated_at := now();
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  new.draft_version := old.draft_version
    + case when new.draft is distinct from old.draft or new.client_name is distinct from old.client_name then 1 else 0 end;
  if new.content is distinct from old.content then
    new.published_at := now();
    new.published_by := auth.uid();
  end if;
  return new;
end;
$$;
revoke execute on function custom_tour_programs_touch() from public, anon, authenticated;

drop trigger if exists custom_tour_programs_touch on custom_tour_programs;
create trigger custom_tour_programs_touch before insert or update on custom_tour_programs
  for each row execute function custom_tour_programs_touch();
