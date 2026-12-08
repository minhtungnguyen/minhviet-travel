-- 0040_share_kit.sql
-- Purpose (Marketing tháng 1, PR C): "Bộ chia sẻ nội dung" (Share Kit) in
-- Admin. Staff prepare a post for Facebook / Zalo / TikTok from a published
-- article, tour ghép or ưu đãi: caption, hashtags, link with UTM tags and
-- the image to upload. A second person approves it, then staff post it BY
-- HAND on the channel and tick "Đã đăng". The site never posts by itself
-- and stores no social password or access token.
--
-- One row = one post for one channel. History is kept (no DELETE policy);
-- a post that is no longer wanted is set to 'archived'.
--
-- Status flow (enforced by the trigger below, not only by the UI):
--   draft ──submit──▶ pending ──approve──▶ approved ──mark shared──▶ shared
--                        │                    │
--                        └──reject──▶ rejected (edit, submit again)
--   Editing caption / link / image of a pending or approved post sends it
--   back to 'pending' (approval is for the exact text that gets posted).
--   Approvers cannot approve their own post, except SUPER_ADMIN (one-person
--   team today).
--
-- Additive only; the app hides Admin → Chia sẻ MXH until this is applied.
--
-- Rollback (policies/0025 rollback first):
--   drop trigger if exists share_kit_posts_guard on share_kit_posts;
--   drop function if exists share_kit_posts_guard();
--   drop table if exists share_kit_posts;

create table if not exists share_kit_posts (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  content_type text not null check (content_type in ('article', 'group_tour', 'deal')),
  -- Slug / key of the item; with content_path it survives a renamed title.
  content_ref text not null check (char_length(content_ref) between 1 and 200),
  content_title text not null check (char_length(content_title) between 1 and 300),
  content_path text not null check (content_path like '/%' and char_length(content_path) <= 300),
  channel text not null check (channel in ('facebook', 'zalo', 'tiktok')),
  caption text not null check (char_length(caption) between 1 and 5000),
  hashtags text[] not null default '{}' check (cardinality(hashtags) <= 30),
  utm_campaign text not null check (utm_campaign ~ '^[a-z0-9][a-z0-9_-]{0,79}$'),
  share_url text not null check (share_url ~ '^https://' and char_length(share_url) <= 600),
  image_url text check (image_url is null or (image_url ~ '^(https://|/)' and char_length(image_url) <= 600)),
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected', 'shared', 'archived')),
  review_note text check (review_note is null or char_length(review_note) <= 500),
  -- Link of the real post after staff published it (optional, for the history).
  shared_post_url text check (shared_post_url is null or (shared_post_url ~ '^https://' and char_length(shared_post_url) <= 600)),
  created_by uuid references user_profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_by uuid references user_profiles(id) on delete set null,
  reviewed_at timestamptz,
  shared_by uuid references user_profiles(id) on delete set null,
  shared_at timestamptz
);

create index if not exists share_kit_posts_status_idx on share_kit_posts(website_id, status, updated_at desc);
create index if not exists share_kit_posts_content_idx on share_kit_posts(website_id, content_type, content_ref, created_at desc);
create index if not exists share_kit_posts_campaign_idx on share_kit_posts(website_id, utm_campaign);

-- Status rules. security invoker: runs with the caller's rights, so
-- auth.uid() / auth_has_permission() describe the real staff member.
create or replace function share_kit_posts_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  content_changed boolean;
begin
  if tg_op = 'INSERT' then
    if new.status not in ('draft', 'pending') then
      raise exception 'Bài chia sẻ mới chỉ được lưu nháp hoặc gửi duyệt';
    end if;
    new.created_by := auth.uid();
    new.reviewed_by := null; new.reviewed_at := null;
    new.shared_by := null; new.shared_at := null; new.shared_post_url := null;
    if new.status = 'pending' then new.submitted_at := now(); end if;
    return new;
  end if;

  -- UPDATE
  if new.created_by is distinct from old.created_by or new.website_id <> old.website_id
     or new.content_type <> old.content_type or new.content_ref <> old.content_ref or new.channel <> old.channel then
    raise exception 'Không được đổi người tạo, kênh hoặc nội dung gốc của bài chia sẻ';
  end if;

  content_changed := new.caption <> old.caption or new.hashtags <> old.hashtags or new.share_url <> old.share_url
    or new.utm_campaign <> old.utm_campaign or new.image_url is distinct from old.image_url;

  if old.status in ('shared', 'archived') and (content_changed or new.status not in (old.status, 'archived')) then
    raise exception 'Bài đã đăng hoặc đã lưu trữ thì không sửa được';
  end if;

  -- Any change to what will be posted needs a new approval.
  if content_changed and old.status in ('pending', 'approved') and new.status in ('approved', 'shared') then
    new.status := 'pending';
  end if;

  if new.status <> old.status then
    if new.status in ('approved', 'rejected') then
      if old.status <> 'pending' then
        raise exception 'Chỉ duyệt được bài đang chờ duyệt';
      end if;
      if not auth_has_permission('share_kit.approve') then
        raise exception 'Bạn không có quyền duyệt bài chia sẻ';
      end if;
      if new.status = 'approved' and old.created_by = auth.uid() and not auth_has_role('SUPER_ADMIN') then
        raise exception 'Người tạo bài không tự duyệt bài của mình';
      end if;
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    elsif new.status = 'pending' then
      if old.status not in ('draft', 'rejected', 'approved', 'pending') then
        raise exception 'Không gửi duyệt lại được bài này';
      end if;
      new.submitted_at := now();
      new.reviewed_by := null; new.reviewed_at := null;
    elsif new.status = 'shared' then
      if old.status <> 'approved' then
        raise exception 'Chỉ bài đã duyệt mới được đánh dấu đã đăng';
      end if;
      new.shared_by := auth.uid();
      new.shared_at := now();
    elsif new.status = 'draft' then
      if old.status not in ('rejected', 'pending') then
        raise exception 'Không chuyển về nháp được';
      end if;
    end if;
  else
    -- Same status: reviewer / sharer fields are only written by the branches above.
    new.reviewed_by := old.reviewed_by; new.reviewed_at := old.reviewed_at;
    new.shared_by := old.shared_by; new.shared_at := old.shared_at;
    if old.status <> 'shared' then new.shared_post_url := old.shared_post_url; end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists share_kit_posts_guard on share_kit_posts;
create trigger share_kit_posts_guard
  before insert or update on share_kit_posts
  for each row execute function share_kit_posts_guard();
