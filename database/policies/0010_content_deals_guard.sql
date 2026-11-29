-- 0010_content_deals_guard.sql
-- Purpose: companion of database/migrations/0023_content_deals.sql.
-- Same function as policies/0008, with ONE change: on a PUBLISHED article,
-- editing `deal` (badge, deadline, conditions) now needs
-- content.article.publish, like editing its title or body. Otherwise an
-- editor could extend a live promotion's deadline without review.
--
-- CREATE OR REPLACE only: the trigger from 0008 keeps pointing at this
-- function, nothing is dropped. Apply AFTER 0023.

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
     and (new.title, new.body, new.excerpt, new.slug, new.deal) is distinct from (old.title, old.body, old.excerpt, old.slug, old.deal)
     and not auth_has_permission('content.article.publish') then
    raise exception 'Missing permission: content.article.publish' using errcode = '42501';
  end if;

  if new.deleted_at is distinct from old.deleted_at and not auth_has_permission('content.article.delete') then
    raise exception 'Missing permission: content.article.delete' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- Trigger-only: never callable through /rest/v1/rpc (same as 0008b).
revoke execute on function content_articles_guard_workflow() from public, anon, authenticated;
