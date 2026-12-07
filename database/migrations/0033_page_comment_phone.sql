-- 0033_page_comment_phone.sql
-- Purpose: owner request 2026-12-07 (follow-up to brief mục 19).
-- Visitors must leave an email AND a Vietnamese phone number to post a
-- question, experience or comment, so anonymous junk stops. Both stay
-- private: only staff with comment.read see them in Admin → Bình luận.
--
-- Additive and safe:
--   * One nullable column. Rows posted before this change and staff
--     replies have no phone, so no NOT NULL; the site's server action is
--     what makes email + phone required for new visitor posts.
--   * The site stores the number normalised to 0xxxxxxxxx (10 digits,
--     mobile) or 0xxxxxxxxxx (11 digits, landline 02x).
--   * The public (anon) role keeps its column-level grant from
--     policies/0018, which does not list this column. The explicit revoke
--     below only makes that intent visible.

alter table page_comments add column if not exists author_phone text;

alter table page_comments drop constraint if exists page_comments_author_phone_format;
alter table page_comments add constraint page_comments_author_phone_format
  check (author_phone is null or author_phone ~ '^0[0-9]{9,10}$');

revoke select (author_phone) on page_comments from anon;

comment on column page_comments.author_phone is
  'Private. Visitor phone (normalised 0xxxxxxxxx). Only staff with comment.read see it.';
