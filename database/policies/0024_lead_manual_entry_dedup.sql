-- 0024_lead_manual_entry_dedup.sql
-- Policies/functions for migrations/0037 (manual lead entry + dedup).
--
-- 1. INSERT on form_submissions for staff, only for the 'manual-entry'
--    form, created_by = caller, inside the caller's organization/website,
--    and assigned to the caller unless they hold forms.submission.assign.
--    Web forms keep inserting through the server with the service role.
-- 2. find_lead_duplicates(phone, email, exclude): which leads share the
--    phone/email. Returns no customer data: only id, date, stage, the
--    assignee's display name and whether the caller may open it. A sale who
--    cannot see the other lead learns only "đã có, do X phụ trách", which is
--    what they need to avoid double work.
-- 3. guard_lead_merge: setting duplicate_of / merged_* is stamped by the DB
--    (who/when) and the target must be a different, non-merged lead.
--
-- Idempotent. Rollback:
--   drop policy if exists "staff_insert_manual_lead" on form_submissions;
--   drop trigger if exists guard_lead_merge on form_submissions;
--   drop function if exists guard_lead_merge();
--   drop function if exists find_lead_duplicates(text, text, uuid);

drop policy if exists "staff_insert_manual_lead" on form_submissions;
create policy "staff_insert_manual_lead" on form_submissions
  for insert to authenticated
  with check (
    auth_has_permission('forms.submission.read')
    and created_by = (select auth.uid())
    and organization_id in (select auth_user_organization_ids())
    and website_id in (select auth_user_website_ids())
    and form_id in (select f.id from forms f where lower(f.key) = 'manual-entry' and f.website_id = form_submissions.website_id)
    and (assigned_to = (select auth.uid()) or auth_has_permission('forms.submission.assign'))
    and duplicate_of is null
  );

create or replace function find_lead_duplicates(p_phone text, p_email text, p_exclude uuid default null)
returns table (id uuid, submitted_at timestamptz, sales_stage text, assignee_name text, can_open boolean, match text)
language sql
security definer
set search_path = public
stable
as $$
  with norm as (
    select
      case
        when regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') ~ '^84[0-9]{9}$' then '0' || substr(regexp_replace(p_phone, '\D', '', 'g'), 3)
        else regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')
      end as phone,
      nullif(lower(btrim(coalesce(p_email, ''))), '') as email
  )
  select s.id, s.submitted_at, s.sales_stage, up.display_name, auth_can_see_lead(s.assigned_to, s.department_id),
         case when length((select phone from norm)) >= 9 and s.phone_normalized = (select phone from norm) then 'phone' else 'email' end
  from form_submissions s
  left join user_profiles up on up.id = s.assigned_to
  where auth_has_permission('forms.submission.read')
    and s.website_id in (select auth_user_website_ids())
    and s.status <> 'SPAM'
    and s.duplicate_of is null
    and (p_exclude is null or s.id <> p_exclude)
    and (
      (length((select phone from norm)) >= 9 and s.phone_normalized = (select phone from norm))
      or ((select email from norm) is not null and s.email_normalized = (select email from norm))
    )
  order by s.submitted_at asc
  limit 20;
$$;

comment on function find_lead_duplicates(text, text, uuid) is
  'Leads sharing a phone (normalized, >= 9 digits) or email. No customer data returned. Empty for callers who cannot read leads.';

revoke execute on function find_lead_duplicates(text, text, uuid) from public, anon;
grant execute on function find_lead_duplicates(text, text, uuid) to authenticated;

create or replace function guard_lead_merge()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.duplicate_of is distinct from old.duplicate_of then
    if new.duplicate_of is not null then
      if exists (select 1 from form_submissions t where t.id = new.duplicate_of and t.duplicate_of is not null) then
        raise exception 'Khách đích đã được gộp vào khách khác, hãy gộp vào khách gốc.' using errcode = '23514';
      end if;
      new.merged_at := now();
      new.merged_by := coalesce(auth.uid(), new.merged_by);
    else
      new.merged_at := null;
      new.merged_by := null;
    end if;
  elsif rbac_is_end_user_request() then
    new.merged_at := old.merged_at;
    new.merged_by := old.merged_by;
  end if;
  -- created_by / source_label are set once at entry; staff cannot rewrite them.
  if rbac_is_end_user_request() then
    new.created_by := old.created_by;
    new.source_label := old.source_label;
  end if;
  return new;
end $$;

revoke execute on function guard_lead_merge() from public, anon;

drop trigger if exists guard_lead_merge on form_submissions;
create trigger guard_lead_merge
  before update on form_submissions
  for each row execute function guard_lead_merge();
