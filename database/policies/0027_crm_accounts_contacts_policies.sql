-- 0027_crm_accounts_contacts_policies.sql
-- RLS for migrations/0042_crm_accounts_contacts.sql (CRM tháng 2, PR 2).
--
-- Same reach as the requests themselves (policies/0022 lead scope):
--   * scope "all" (CEO, quản trị, MANAGER, OPS_MANAGER...): every record
--   * otherwise a person / company is visible when the caller created it, or
--     can see at least one request linked to it (SALES: their own customers;
--     SALES_MANAGER: their team's), or (company) can see one of its contacts.
-- Everyone who reads requests may create records and edit what they see.
-- No DELETE (records are merged later, never hard-deleted).
--
-- Guards (end-user requests only; service role / SQL editor are trusted):
--   * a request may only be linked to a person / company the caller can see
--   * a person may only be put under a company the caller can see
-- so nobody reaches someone else's customer by guessing an id.
--
-- find_account_by_tax_code(mst): when an MST is already taken by a company
-- the caller cannot see, return only its name-less hint (exists + can_open)
-- so the app can say "đã có, nhờ quản lý gắn" without leaking the record.
--
-- Rollback:
--   drop trigger if exists guard_lead_customer_link on form_submissions;
--   drop trigger if exists guard_contact_account_link on crm_contacts;
--   drop function if exists guard_lead_customer_link();
--   drop function if exists guard_contact_account_link();
--   drop function if exists find_account_by_tax_code(text);
--   drop trigger if exists guard_crm_created_by on crm_contacts;
--   drop trigger if exists guard_crm_created_by on crm_accounts;
--   drop function if exists guard_crm_created_by();
--   drop policy if exists "staff_read_crm_contacts" on crm_contacts;
--   drop policy if exists "staff_insert_crm_contacts" on crm_contacts;
--   drop policy if exists "staff_update_crm_contacts" on crm_contacts;
--   drop policy if exists "staff_read_crm_accounts" on crm_accounts;
--   drop policy if exists "staff_insert_crm_accounts" on crm_accounts;
--   drop policy if exists "staff_update_crm_accounts" on crm_accounts;
--   drop function if exists auth_can_see_account(uuid);
--   drop function if exists auth_can_see_contact(uuid);

create or replace function auth_can_see_contact(p_contact uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select case
    when p_contact is null then false
    when auth_lead_scope() is null then false
    when auth_lead_scope() = 'all' then true
    else exists (select 1 from crm_contacts c where c.id = p_contact and c.created_by = (select auth.uid()))
      or exists (
        select 1 from form_submissions s
        where s.contact_id = p_contact and auth_can_see_lead(s.assigned_to, s.department_id)
      )
  end;
$$;

create or replace function auth_can_see_account(p_account uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select case
    when p_account is null then false
    when auth_lead_scope() is null then false
    when auth_lead_scope() = 'all' then true
    else exists (select 1 from crm_accounts a where a.id = p_account and a.created_by = (select auth.uid()))
      or exists (
        select 1 from form_submissions s
        where s.account_id = p_account and auth_can_see_lead(s.assigned_to, s.department_id)
      )
      or exists (
        select 1 from crm_contacts c
        where c.account_id = p_account and auth_can_see_contact(c.id)
      )
  end;
$$;

revoke execute on function auth_can_see_contact(uuid) from public, anon;
revoke execute on function auth_can_see_account(uuid) from public, anon;
grant execute on function auth_can_see_contact(uuid) to authenticated;
grant execute on function auth_can_see_account(uuid) to authenticated;

drop policy if exists "staff_read_crm_contacts" on crm_contacts;
drop policy if exists "staff_insert_crm_contacts" on crm_contacts;
drop policy if exists "staff_update_crm_contacts" on crm_contacts;
drop policy if exists "staff_read_crm_accounts" on crm_accounts;
drop policy if exists "staff_insert_crm_accounts" on crm_accounts;
drop policy if exists "staff_update_crm_accounts" on crm_accounts;

create policy "staff_read_crm_contacts" on crm_contacts
  for select to authenticated
  using (auth_has_permission('forms.submission.read') and (created_by = (select auth.uid()) or auth_can_see_contact(id)));
create policy "staff_insert_crm_contacts" on crm_contacts
  for insert to authenticated
  with check (auth_has_permission('forms.submission.read') and created_by = (select auth.uid()));
create policy "staff_update_crm_contacts" on crm_contacts
  for update to authenticated
  using (auth_has_permission('forms.submission.read') and (created_by = (select auth.uid()) or auth_can_see_contact(id)))
  with check (auth_has_permission('forms.submission.read'));

create policy "staff_read_crm_accounts" on crm_accounts
  for select to authenticated
  using (auth_has_permission('forms.submission.read') and (created_by = (select auth.uid()) or auth_can_see_account(id)));
create policy "staff_insert_crm_accounts" on crm_accounts
  for insert to authenticated
  with check (auth_has_permission('forms.submission.read') and created_by = (select auth.uid()));
create policy "staff_update_crm_accounts" on crm_accounts
  for update to authenticated
  using (auth_has_permission('forms.submission.read') and (created_by = (select auth.uid()) or auth_can_see_account(id)))
  with check (auth_has_permission('forms.submission.read'));

grant select, insert, update on crm_contacts to authenticated;
grant select, insert, update on crm_accounts to authenticated;
revoke all on crm_contacts from anon;
revoke all on crm_accounts from anon;

-- created_by never changes after insert (it grants visibility).
create or replace function guard_crm_created_by()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.created_by is distinct from old.created_by and rbac_is_end_user_request() then
    raise exception 'Không được đổi người tạo hồ sơ.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists guard_crm_created_by on crm_contacts;
create trigger guard_crm_created_by before update of created_by on crm_contacts
  for each row execute function guard_crm_created_by();
drop trigger if exists guard_crm_created_by on crm_accounts;
create trigger guard_crm_created_by before update of created_by on crm_accounts
  for each row execute function guard_crm_created_by();

create or replace function guard_lead_customer_link()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not rbac_is_end_user_request() then
    return new;
  end if;
  if new.contact_id is not null and new.contact_id is distinct from old.contact_id and not auth_can_see_contact(new.contact_id) then
    raise exception 'Không tìm thấy hồ sơ khách này hoặc bạn không có quyền.' using errcode = '42501';
  end if;
  if new.account_id is not null and new.account_id is distinct from old.account_id and not auth_can_see_account(new.account_id) then
    raise exception 'Không tìm thấy công ty này hoặc bạn không có quyền.' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function guard_lead_customer_link() from public, anon;
drop trigger if exists guard_lead_customer_link on form_submissions;
create trigger guard_lead_customer_link
  before update of contact_id, account_id on form_submissions
  for each row execute function guard_lead_customer_link();

create or replace function guard_contact_account_link()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not rbac_is_end_user_request() then
    return new;
  end if;
  if new.account_id is not null
     and (tg_op = 'INSERT' or new.account_id is distinct from old.account_id)
     and not auth_can_see_account(new.account_id) then
    raise exception 'Không tìm thấy công ty này hoặc bạn không có quyền.' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function guard_contact_account_link() from public, anon;
drop trigger if exists guard_contact_account_link on crm_contacts;
create trigger guard_contact_account_link
  before insert or update of account_id on crm_contacts
  for each row execute function guard_contact_account_link();

-- MST lookup without leaking the record: exists + whether the caller may open it.
create or replace function find_account_by_tax_code(p_tax_code text)
returns table (account_id uuid, can_open boolean)
language sql
security definer
set search_path = public
stable
as $$
  select case when auth_can_see_account(a.id) then a.id end, auth_can_see_account(a.id)
  from crm_accounts a
  where auth_has_permission('forms.submission.read')
    and a.merged_into_id is null
    and a.tax_code = normalize_tax_code(p_tax_code)
  limit 1;
$$;
revoke execute on function find_account_by_tax_code(text) from public, anon;
grant execute on function find_account_by_tax_code(text) to authenticated;
