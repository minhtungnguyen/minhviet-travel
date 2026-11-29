-- 0008_content_hub_policies.sql
-- Purpose: RLS + workflow guard for database/migrations/0020_content_hub.sql.
-- Numbered 0008 because 0007 is taken by the RBAC hardening fix
-- (branch claude/project-thread-v4lstm). Apply AFTER that fix.
--
-- Two lessons from CONTENT-HUB-AUDIT.md §7 are applied here:
--   §7.2  RLS policies are OR-ed, so a broad "for all ... update" policy
--         silently lets an editor set status = 'PUBLISHED' and skip review.
--         Content articles therefore get a BEFORE trigger that checks the
--         publish/review permission for every status change made by a
--         signed-in user, whatever policy let the row through.
--   §7.3  seo_metadata was readable by anon for every row, leaking drafts.
--         Anonymous reads of article/category SEO rows are now limited to
--         published articles and active categories.

-- content_categories --------------------------------------------------------
alter table content_categories enable row level security;

create policy "public_read_active_content_categories" on content_categories
  for select to anon, authenticated
  using (status = 'ACTIVE' and deleted_at is null);
create policy "staff_read_all_content_categories" on content_categories
  for select to authenticated using (auth_has_permission('content.article.read'));
create policy "staff_write_content_categories" on content_categories
  for all to authenticated
  using (auth_has_permission('content.taxonomy.manage'))
  with check (auth_has_permission('content.taxonomy.manage'));

-- content_tags ---------------------------------------------------------------
alter table content_tags enable row level security;

create policy "public_read_content_tags" on content_tags
  for select to anon, authenticated using (true);
create policy "staff_write_content_tags" on content_tags
  for all to authenticated
  using (auth_has_permission('content.taxonomy.manage') or auth_has_permission('content.article.update'))
  with check (auth_has_permission('content.taxonomy.manage') or auth_has_permission('content.article.update'));

-- content_authors ------------------------------------------------------------
alter table content_authors enable row level security;

create policy "public_read_active_content_authors" on content_authors
  for select to anon, authenticated using (status = 'ACTIVE');
create policy "staff_read_all_content_authors" on content_authors
  for select to authenticated using (auth_has_permission('content.article.read'));
create policy "staff_write_content_authors" on content_authors
  for all to authenticated
  using (auth_has_permission('content.author.manage'))
  with check (auth_has_permission('content.author.manage'));

-- content_articles -----------------------------------------------------------
alter table content_articles enable row level security;

create policy "public_read_published_content_articles" on content_articles
  for select to anon, authenticated
  using (status = 'PUBLISHED' and published_at <= now() and deleted_at is null);
create policy "staff_read_all_content_articles" on content_articles
  for select to authenticated using (auth_has_permission('content.article.read'));
create policy "staff_insert_content_articles" on content_articles
  for insert to authenticated
  with check (auth_has_permission('content.article.create'));
create policy "staff_update_content_articles" on content_articles
  for update to authenticated
  using (auth_has_permission('content.article.update') or auth_has_permission('content.article.publish'))
  with check (auth_has_permission('content.article.update') or auth_has_permission('content.article.publish'));
-- No DELETE policy: articles are soft-deleted (deleted_at) through UPDATE,
-- and the guard below requires content.article.delete for that.

create or replace function content_articles_guard_workflow()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Service-role / migrations / seeds run without auth.uid(): not guarded.
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'DRAFT' then
      raise exception 'New articles must start as DRAFT' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if new.status in ('PUBLISHED', 'SCHEDULED') and not auth_has_permission('content.article.publish') then
      raise exception 'Missing permission: content.article.publish' using errcode = '42501';
    end if;
    if new.status = 'APPROVED' and not auth_has_permission('content.article.review') then
      raise exception 'Missing permission: content.article.review' using errcode = '42501';
    end if;
    if old.status in ('PUBLISHED', 'SCHEDULED') and new.status not in ('PUBLISHED', 'SCHEDULED')
       and not auth_has_permission('content.article.publish') then
      raise exception 'Missing permission: content.article.publish' using errcode = '42501';
    end if;
  end if;

  if new.published_at is distinct from old.published_at and not auth_has_permission('content.article.publish') then
    raise exception 'Missing permission: content.article.publish' using errcode = '42501';
  end if;

  -- Editing the content of a live article is a publish action too.
  if old.status = 'PUBLISHED' and new.status = 'PUBLISHED'
     and (new.title, new.body, new.excerpt, new.slug) is distinct from (old.title, old.body, old.excerpt, old.slug)
     and not auth_has_permission('content.article.publish') then
    raise exception 'Missing permission: content.article.publish' using errcode = '42501';
  end if;

  if new.deleted_at is distinct from old.deleted_at and not auth_has_permission('content.article.delete') then
    raise exception 'Missing permission: content.article.delete' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger content_articles_guard_workflow
  before insert or update on content_articles
  for each row execute function content_articles_guard_workflow();
-- Trigger-only: never callable through /rest/v1/rpc (Supabase lint 0028/0029).
revoke execute on function content_articles_guard_workflow() from public, anon, authenticated;

-- join tables follow their article --------------------------------------------
alter table content_article_tags enable row level security;
alter table content_article_destinations enable row level security;

create policy "public_read_published_article_tags" on content_article_tags
  for select to anon, authenticated
  using (exists (
    select 1 from content_articles a where a.id = content_article_tags.article_id
    and a.status = 'PUBLISHED' and a.published_at <= now() and a.deleted_at is null
  ));
create policy "staff_all_article_tags" on content_article_tags
  for all to authenticated
  using (auth_has_permission('content.article.update'))
  with check (auth_has_permission('content.article.update'));

create policy "public_read_published_article_destinations" on content_article_destinations
  for select to anon, authenticated
  using (exists (
    select 1 from content_articles a where a.id = content_article_destinations.article_id
    and a.status = 'PUBLISHED' and a.published_at <= now() and a.deleted_at is null
  ));
create policy "staff_all_article_destinations" on content_article_destinations
  for all to authenticated
  using (auth_has_permission('content.article.update'))
  with check (auth_has_permission('content.article.update'));

-- revisions: staff only, insert + read, never update/delete ------------------
alter table content_article_revisions enable row level security;

create policy "staff_read_article_revisions" on content_article_revisions
  for select to authenticated using (auth_has_permission('content.article.read'));
create policy "staff_insert_article_revisions" on content_article_revisions
  for insert to authenticated with check (auth_has_permission('content.article.update'));

-- slug_history: the public /tin-tuc/[slug] page must be able to 301 an old
-- slug to the article's current one. Only rows of currently published
-- articles are exposed (a renamed draft's old slug stays private).
create policy "public_read_published_article_slug_history" on slug_history
  for select to anon, authenticated
  using (
    entity_type = 'content_article'
    and exists (
      select 1 from content_articles a where a.id = slug_history.entity_id
      and a.status = 'PUBLISHED' and a.published_at <= now() and a.deleted_at is null
    )
  );

-- Renaming a live article is a publish action, so only publishers record
-- its old slug (slug_history had no INSERT policy at all before this).
create policy "publisher_insert_article_slug_history" on slug_history
  for insert to authenticated
  with check (entity_type = 'content_article' and auth_has_permission('content.article.publish'));

-- seo_metadata: stop leaking draft article SEO rows to anon (§7.3) ----------
-- Other entity types keep the previous behaviour unchanged.
-- ALTER (not drop + create) so the policy is never missing, even briefly.
alter policy "public_read_seo_metadata" on seo_metadata
  to anon, authenticated
  using (
    case entity_type
      when 'content_article' then exists (
        select 1 from content_articles a where a.id = seo_metadata.entity_id
        and a.status = 'PUBLISHED' and a.published_at <= now() and a.deleted_at is null
      )
      when 'content_category' then exists (
        select 1 from content_categories c where c.id = seo_metadata.entity_id
        and c.status = 'ACTIVE' and c.deleted_at is null
      )
      else true
    end
  );
create policy "staff_read_all_seo_metadata" on seo_metadata
  for select to authenticated using (auth_has_permission('seo.metadata.update') or auth_has_permission('content.article.read'));
