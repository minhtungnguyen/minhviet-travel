-- 0021_content_article_cover_path.sql
-- Purpose: let an article use an image that already ships with the website
-- (/public, e.g. /images/tin-tuc/x.webp) as its cover, until the Media
-- library has a real upload flow (CONTENT-HUB-AUDIT.md §2). Additive only.
-- featured_media_id still wins when both are set.

alter table content_articles
  add column if not exists cover_image_path text
  check (cover_image_path is null or cover_image_path ~ '^/[A-Za-z0-9._-][A-Za-z0-9._/-]*$');
