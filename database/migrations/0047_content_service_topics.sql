-- 0047_content_service_topics.sql
-- Purpose (brief "News service topics & related content", cổng A duyệt 13/12/2026):
-- a Tin tức article keeps exactly ONE "Chuyên mục chính"
-- (content_articles.primary_category_id, unchanged) and can additionally be
-- linked to MANY "Chủ đề dịch vụ liên quan" (Vé máy bay, Vé vui chơi, Tour...).
-- Service pages (/ve-may-bay first) read their article block from this link.
--
--   content_service_topics          stable taxonomy: key (logical id, never
--                                   reused), display name, ACTIVE/INACTIVE, order.
--                                   Which URL shows which topic is app config
--                                   (lib/content/service-topic-routes.ts), so one
--                                   topic can serve several pages.
--   content_article_service_topics  article <-> topic, one row per pair.
--   content_articles.expires_at     optional "Hiển thị đến": after this moment the
--                                   article stops appearing in service-page blocks
--                                   (the article URL itself stays readable and
--                                   shows an "đã hết hạn" note).
--
-- Additive only: no existing column, row or category is changed.
-- RLS: database/policies/0030_content_service_topics_policies.sql.
-- Topic list + safe backfill: database/seeds/0047_content_service_topics.sql.
--
-- Rollback (policies/0030 rollback first):
--   drop table if exists content_article_service_topics;
--   drop table if exists content_service_topics;
--   drop index if exists content_articles_expires_at_idx;
--   alter table content_articles drop column if exists expires_at;
-- Once editors have linked topics, prefer a forward migration over this rollback.

create table if not exists content_service_topics (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  key text not null check (key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(key) <= 40),
  name text not null check (length(btrim(name)) between 1 and 80),
  description text check (description is null or length(description) <= 300),
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'INACTIVE')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists content_service_topics_website_key_idx on content_service_topics(website_id, key);
drop trigger if exists set_updated_at on content_service_topics;
create trigger set_updated_at before update on content_service_topics
  for each row execute function set_updated_at();

create table if not exists content_article_service_topics (
  article_id uuid not null references content_articles(id) on delete cascade,
  -- A topic in use cannot be deleted: set it INACTIVE instead.
  topic_id uuid not null references content_service_topics(id) on delete restrict,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  primary key (article_id, topic_id)
);
-- Reverse lookup "articles of topic X" (the PK already serves article -> topics).
create index if not exists content_article_service_topics_topic_idx on content_article_service_topics(topic_id, article_id);

alter table content_articles add column if not exists expires_at timestamptz;
create index if not exists content_articles_expires_at_idx on content_articles(expires_at) where expires_at is not null;
