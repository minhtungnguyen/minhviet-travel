-- 0020_content_hub.sql
-- Purpose: Content Hub Phase 1 (docs/audit/CONTENT-HUB-AUDIT.md §4).
-- News / knowledge articles with categories, tags, authors and revision
-- history. Additive only: no existing table is dropped or renamed.
--
-- Reuses, instead of duplicating:
--   * cms_lifecycle_status (0002) for the editorial workflow
--   * media_assets (0008) for featured images and author avatars
--   * seo_metadata / slug_history / redirect_rules (0012) for SEO, with
--     entity_type = 'content_article' | 'content_category'
--   * audit_logs (0013) via the application layer
--   * destinations (0007) for destination tagging
--
-- Numbering: 0014/0015 exist on the live database but are not in the repo
-- yet (see docs/audit/CONTENT-HUB-AUDIT.md §7.5), so this file starts at
-- 0020 and must never be renumbered into that gap.
--
-- Article body is structured JSON blocks validated by Zod in
-- modules/content/schemas — never raw HTML (same rule as cms_blocks).

-- Categories ---------------------------------------------------------------
create table content_categories (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  parent_id uuid references content_categories(id) on delete restrict,
  locale text not null references languages(code),
  slug text not null,
  name text not null,
  description text,
  position integer not null default 0,
  status entity_status not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (parent_id is null or parent_id <> id)
);
create trigger set_updated_at before update on content_categories
  for each row execute function set_updated_at();
create unique index content_categories_website_locale_slug_idx
  on content_categories(website_id, locale, lower(slug)) where deleted_at is null;
create index content_categories_parent_id_idx on content_categories(parent_id);

-- Tags ---------------------------------------------------------------------
create table content_tags (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  locale text not null references languages(code),
  slug text not null,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on content_tags
  for each row execute function set_updated_at();
create unique index content_tags_website_locale_slug_idx
  on content_tags(website_id, locale, lower(slug));

-- Authors (public bylines; not necessarily system users) ---------------------
create table content_authors (
  id uuid primary key default gen_random_uuid(),
  website_id uuid references websites(id) on delete cascade, -- null = all websites of the brand
  user_id uuid references auth.users(id) on delete set null,
  slug text not null,
  display_name text not null,
  avatar_media_id uuid references media_assets(id) on delete set null,
  position_title text,
  bio text,
  expertise text[] not null default '{}',
  same_as text[] not null default '{}', -- public profile URLs for E-E-A-T (LinkedIn, ...)
  status entity_status not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on content_authors
  for each row execute function set_updated_at();
create unique index content_authors_slug_idx on content_authors(lower(slug));

-- Articles -----------------------------------------------------------------
create table content_articles (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  locale text not null references languages(code),
  slug text not null,
  primary_category_id uuid not null references content_categories(id) on delete restrict,
  author_id uuid references content_authors(id) on delete set null,
  reviewer_id uuid references content_authors(id) on delete set null,
  status cms_lifecycle_status not null default 'DRAFT',
  title text not null,
  excerpt text,
  body jsonb not null default '[]'::jsonb,
  -- Lowercased, diacritics-stripped title + excerpt + body text, written by
  -- the application on every save, so "da nang" finds "Đà Nẵng" without
  -- needing the unaccent extension.
  search_text text not null default '',
  featured_media_id uuid references media_assets(id) on delete set null,
  schema_type text not null default 'Article' check (schema_type in ('Article', 'BlogPosting', 'NewsArticle')),
  is_featured boolean not null default false,
  reading_minutes integer,
  scheduled_publish_at timestamptz,
  published_at timestamptz,
  content_modified_at timestamptz,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (jsonb_typeof(body) = 'array')
);
create trigger set_updated_at before update on content_articles
  for each row execute function set_updated_at();
create unique index content_articles_website_locale_slug_idx
  on content_articles(website_id, locale, lower(slug)) where deleted_at is null;
create index content_articles_public_listing_idx
  on content_articles(website_id, locale, status, published_at desc) where deleted_at is null;
create index content_articles_primary_category_id_idx on content_articles(primary_category_id);
create index content_articles_author_id_idx on content_articles(author_id);

create table content_article_tags (
  article_id uuid not null references content_articles(id) on delete cascade,
  tag_id uuid not null references content_tags(id) on delete cascade,
  primary key (article_id, tag_id)
);
create index content_article_tags_tag_id_idx on content_article_tags(tag_id);

create table content_article_destinations (
  article_id uuid not null references content_articles(id) on delete cascade,
  destination_id uuid not null references destinations(id) on delete cascade,
  primary key (article_id, destination_id)
);

-- Revision history: append-only snapshot of the editable fields on every save.
create table content_article_revisions (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references content_articles(id) on delete cascade,
  revision_number integer not null,
  snapshot jsonb not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (article_id, revision_number)
);
create trigger content_article_revisions_forbid_mutation
  before update on content_article_revisions
  for each row execute function forbid_mutation();

-- Category slugs and article slugs share the /tin-tuc/[slug] namespace ------
-- (CONTENT-HUB-AUDIT.md §6.2, option A). Enforced here, not only in the app.
create or replace function content_assert_slug_namespace()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.deleted_at is not null then
    return new;
  end if;
  if tg_table_name = 'content_articles' then
    if exists (
      select 1 from content_categories c
      where c.website_id = new.website_id and c.locale = new.locale
        and lower(c.slug) = lower(new.slug) and c.deleted_at is null
    ) then
      raise exception 'Slug "%" is already used by a category', new.slug using errcode = '23505';
    end if;
  else
    if exists (
      select 1 from content_articles a
      where a.website_id = new.website_id and a.locale = new.locale
        and lower(a.slug) = lower(new.slug) and a.deleted_at is null
    ) then
      raise exception 'Slug "%" is already used by an article', new.slug using errcode = '23505';
    end if;
  end if;
  return new;
end;
$$;

create trigger content_articles_slug_namespace
  before insert or update of slug, website_id, locale, deleted_at on content_articles
  for each row execute function content_assert_slug_namespace();
create trigger content_categories_slug_namespace
  before insert or update of slug, website_id, locale, deleted_at on content_categories
  for each row execute function content_assert_slug_namespace();

-- seo_metadata: focus keywords for the SEO panel --------------------------
alter table seo_metadata
  add column if not exists focus_keyword text,
  add column if not exists secondary_keywords text[] not null default '{}';
