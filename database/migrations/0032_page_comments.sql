-- 0032_page_comments.sql
-- Purpose: brief mục 19. Visitor questions/comments and tour experience
-- posts on tour detail pages and news articles, moderated in
-- Admin → Bình luận.
--
-- Rules carried by the schema:
--   * Nobody needs an account to post. Every visitor post starts PENDING
--     and is only shown after staff approve it.
--   * The optional email is for staff to answer privately. It is never
--     readable by the public API (column grants in policies 0018).
--   * `verified_booking` ("đã tham gia tour") can only be set by staff with
--     a booking reference written down; visitors cannot claim it.
--   * No star ratings: comments and experiences are never averaged into a
--     score shown as proof.
--   * Staff replies are rows with is_staff_reply = true and a parent_id.
--     One level only: a reply never has replies of its own.
--
-- Additive only. Reuses websites (0004) and set_updated_at() (0001).

create type page_comment_kind as enum ('QUESTION', 'EXPERIENCE', 'COMMENT');
create type page_comment_status as enum ('PENDING', 'APPROVED', 'REJECTED', 'SPAM');

create table page_comments (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  -- Public path of the page the post belongs to, e.g. /tour-ghep-quoc-te/nhat-ban-5n4d
  -- or /tin-tuc/kinh-nghiem-di-sapa. A path, not a foreign key, so one table
  -- serves tours from code, tour ghép from the database and articles.
  page_path text not null,
  page_title text not null default '',
  kind page_comment_kind not null default 'COMMENT',
  parent_id uuid references page_comments(id) on delete cascade,
  author_name text not null,
  -- Private. Only staff with comment.read see it.
  author_email text,
  body text not null,
  status page_comment_status not null default 'PENDING',
  is_staff_reply boolean not null default false,
  verified_booking boolean not null default false,
  -- Booking code / note staff wrote when ticking verified_booking. Private.
  verified_note text,
  -- sha256 of IP + server salt, for rate limiting. Never the raw IP.
  ip_hash text,
  user_agent text,
  moderated_by uuid references auth.users(id),
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (page_path ~ '^/[a-z0-9/_-]+$' and length(page_path) <= 300),
  check (length(author_name) between 1 and 80),
  check (length(body) between 1 and 3000),
  check (author_email is null or author_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  check (not verified_booking or (kind = 'EXPERIENCE' and verified_note is not null and length(trim(verified_note)) > 0)),
  check (not is_staff_reply or parent_id is not null)
);
create trigger set_updated_at before update on page_comments
  for each row execute function set_updated_at();

-- Public list for one page: approved, newest first.
create index page_comments_public_idx on page_comments(website_id, page_path, created_at desc)
  where status = 'APPROVED' and deleted_at is null;
-- Moderation queue.
create index page_comments_queue_idx on page_comments(website_id, status, created_at desc) where deleted_at is null;
-- Rate limiting lookups.
create index page_comments_ip_idx on page_comments(ip_hash, created_at desc) where ip_hash is not null;
create index page_comments_parent_idx on page_comments(parent_id) where parent_id is not null;

-- A visitor's words stay the visitor's words: moderation can approve, hide,
-- mark spam or verify, but never rewrite what a visitor posted.
create or replace function page_comments_keep_visitor_text()
returns trigger language plpgsql set search_path = public as $$
begin
  if not old.is_staff_reply and (
    new.body is distinct from old.body or
    new.author_name is distinct from old.author_name or
    new.kind is distinct from old.kind or
    new.page_path is distinct from old.page_path or
    new.is_staff_reply is distinct from old.is_staff_reply
  ) then
    raise exception 'Không được sửa nội dung khách đã gửi';
  end if;
  return new;
end $$;
create trigger page_comments_keep_visitor_text before update on page_comments
  for each row execute function page_comments_keep_visitor_text();
