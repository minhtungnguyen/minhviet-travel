-- 0030_content_service_topics_policies.sql
-- Purpose: RLS for database/migrations/0047_content_service_topics.sql.
--
--   Visitors (anon)   read ACTIVE topics, and topic links of articles that are
--                     PUBLISHED, published_at <= now() and not deleted (same rule
--                     as content_article_tags in policies/0008), so a draft's
--                     topics never leak.
--   Staff             content.article.read sees every topic of their websites;
--                     content.article.update links/unlinks topics; linking on a
--                     live (PUBLISHED/SCHEDULED) article also needs
--                     content.article.publish, like editing its text;
--                     only content.taxonomy.manage adds/renames/hides topics.
--   Nobody deletes a topic through the API (set INACTIVE).
-- expires_at is a column of content_articles, covered by its existing
-- policies (content.article.update).
--
-- Rollback:
--   drop policy if exists "public_read_active_service_topics" on content_service_topics;
--   drop policy if exists "staff_read_service_topics" on content_service_topics;
--   drop policy if exists "staff_insert_service_topics" on content_service_topics;
--   drop policy if exists "staff_update_service_topics" on content_service_topics;
--   drop policy if exists "public_read_published_article_service_topics" on content_article_service_topics;
--   drop policy if exists "staff_read_article_service_topics" on content_article_service_topics;
--   drop policy if exists "staff_insert_article_service_topics" on content_article_service_topics;
--   drop policy if exists "staff_delete_article_service_topics" on content_article_service_topics;
--   drop function if exists content_article_topic_editable(uuid);

alter table content_service_topics enable row level security;
alter table content_article_service_topics enable row level security;

create policy "public_read_active_service_topics" on content_service_topics
  for select to anon, authenticated
  using (status = 'ACTIVE');
create policy "staff_read_service_topics" on content_service_topics
  for select to authenticated
  using (auth_has_permission('content.article.read') and website_id in (select auth_user_website_ids()));
create policy "staff_insert_service_topics" on content_service_topics
  for insert to authenticated
  with check (auth_has_permission('content.taxonomy.manage') and website_id in (select auth_user_website_ids()));
create policy "staff_update_service_topics" on content_service_topics
  for update to authenticated
  using (auth_has_permission('content.taxonomy.manage') and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('content.taxonomy.manage') and website_id in (select auth_user_website_ids()));

-- True when the signed-in user may change the topics of this article:
-- content.article.update, the article is on one of their websites, and a
-- live article additionally needs content.article.publish.
create or replace function content_article_topic_editable(p_article_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from content_articles a
    where a.id = p_article_id
      and a.deleted_at is null
      and auth_has_permission('content.article.update')
      and a.website_id in (select auth_user_website_ids())
      and (a.status not in ('PUBLISHED', 'SCHEDULED') or auth_has_permission('content.article.publish'))
  );
$$;
revoke execute on function content_article_topic_editable(uuid) from public, anon;
grant execute on function content_article_topic_editable(uuid) to authenticated;

create policy "public_read_published_article_service_topics" on content_article_service_topics
  for select to anon, authenticated
  using (exists (
    select 1 from content_articles a where a.id = content_article_service_topics.article_id
    and a.status = 'PUBLISHED' and a.published_at <= now() and a.deleted_at is null
  ));
create policy "staff_read_article_service_topics" on content_article_service_topics
  for select to authenticated
  using (auth_has_permission('content.article.read'));
-- The topic must be ACTIVE and belong to the article's website.
create policy "staff_insert_article_service_topics" on content_article_service_topics
  for insert to authenticated
  with check (
    content_article_topic_editable(article_id)
    and exists (
      select 1 from content_service_topics t join content_articles a on a.website_id = t.website_id
      where t.id = content_article_service_topics.topic_id and a.id = content_article_service_topics.article_id
        and t.status = 'ACTIVE'
    )
  );
create policy "staff_delete_article_service_topics" on content_article_service_topics
  for delete to authenticated
  using (content_article_topic_editable(article_id));
