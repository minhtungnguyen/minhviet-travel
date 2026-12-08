-- 0042_crm_accounts_contacts.sql
-- Purpose (CRM tháng 2, PR 2): customer records, following ADR-03 of the
-- 2030 platform audit (Contact = a person, Account = a business customer,
-- form_submissions stays the raw inbox and is linked, never rewritten).
--
--   crm_accounts   business customers ("công ty"): name, mã số thuế (MST,
--                  unique per website), address, note. NOT `organizations`
--                  (that table is Minh Việt's own legal entities).
--   crm_contacts   people: name, phone, email, job title, optional company,
--                  "người liên hệ chính" flag. A company has many contacts.
--   form_submissions.contact_id / account_id
--                  which person / company a request belongs to.
--
-- Returning customers: a BEFORE INSERT trigger links every new request to the
-- oldest contact with the same phone (VN form, >= 9 digits) or email, and
-- copies that contact's company. No match: a new contact is created from the
-- request (except SPAM); on a match, a phone or email the contact is still
-- missing is filled in. Existing requests are back-filled below, oldest
-- first, so repeat customers already group together.
--
-- RLS + the "only link to records you can see" guards are in
-- policies/0027_crm_accounts_contacts_policies.sql.
--
-- Rollback (policies/0027 rollback first):
--   drop trigger if exists link_lead_to_contact on form_submissions;
--   drop function if exists link_lead_to_contact();
--   alter table form_submissions drop column if exists contact_id, drop column if exists account_id;
--   drop table if exists crm_contacts;
--   drop table if exists crm_accounts;
--   drop function if exists normalize_vn_phone(text);
--   drop function if exists normalize_tax_code(text);

-- Same rule as form_submissions.phone_normalized (migration 0037).
create or replace function normalize_vn_phone(p text)
returns text
language sql
immutable
as $$
  select case
    when regexp_replace(coalesce(p, ''), '\D', '', 'g') ~ '^84[0-9]{9}$' then '0' || substr(regexp_replace(p, '\D', '', 'g'), 3)
    else nullif(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '')
  end;
$$;

-- "0101 234 567", "0101234567-001" -> "0101234567", "0101234567-001"; null when empty.
create or replace function normalize_tax_code(p text)
returns text
language sql
immutable
as $$
  select nullif(regexp_replace(upper(coalesce(p, '')), '[^0-9-]', '', 'g'), '');
$$;

create table if not exists crm_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  website_id uuid not null references websites(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  tax_code text check (tax_code is null or tax_code ~ '^[0-9]{10}(-[0-9]{3})?$'),
  address text check (address is null or char_length(address) <= 300),
  note text check (note is null or char_length(note) <= 2000),
  created_by uuid default auth.uid() references user_profiles(id) on delete set null,
  merged_into_id uuid references crm_accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crm_accounts_not_self_merge check (merged_into_id is null or merged_into_id <> id)
);
-- One live record per MST (branches "-001" are separate taxpayers).
create unique index if not exists crm_accounts_tax_code_uniq
  on crm_accounts(website_id, tax_code) where tax_code is not null and merged_into_id is null;
create index if not exists crm_accounts_website_idx on crm_accounts(website_id, created_at desc);

create table if not exists crm_contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  website_id uuid not null references websites(id) on delete cascade,
  account_id uuid references crm_accounts(id) on delete set null,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 160),
  phone text check (phone is null or char_length(phone) <= 40),
  email text check (email is null or char_length(email) <= 254),
  phone_normalized text generated always as (normalize_vn_phone(phone)) stored,
  email_normalized text generated always as (nullif(lower(btrim(email)), '')) stored,
  job_title text check (job_title is null or char_length(job_title) <= 120),
  is_primary boolean not null default false,
  note text check (note is null or char_length(note) <= 2000),
  created_by uuid default auth.uid() references user_profiles(id) on delete set null,
  merged_into_id uuid references crm_contacts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crm_contacts_not_self_merge check (merged_into_id is null or merged_into_id <> id)
);
create index if not exists crm_contacts_phone_idx on crm_contacts(website_id, phone_normalized) where merged_into_id is null;
create index if not exists crm_contacts_email_idx on crm_contacts(website_id, email_normalized) where merged_into_id is null and email_normalized is not null;
create index if not exists crm_contacts_account_idx on crm_contacts(account_id);

drop trigger if exists set_updated_at on crm_accounts;
create trigger set_updated_at before update on crm_accounts for each row execute function set_updated_at();
drop trigger if exists set_updated_at on crm_contacts;
create trigger set_updated_at before update on crm_contacts for each row execute function set_updated_at();

alter table crm_accounts enable row level security;
alter table crm_contacts enable row level security;

alter table form_submissions
  add column if not exists contact_id uuid references crm_contacts(id) on delete set null,
  add column if not exists account_id uuid references crm_accounts(id) on delete set null;
create index if not exists form_submissions_contact_idx on form_submissions(contact_id);
create index if not exists form_submissions_account_idx on form_submissions(account_id);

-- Oldest live contact in the website sharing the phone (>= 9 digits) or email.
create or replace function find_contact_for(p_website uuid, p_phone text, p_email text)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id
  from crm_contacts c
  where c.website_id = p_website
    and c.merged_into_id is null
    and (
      (char_length(coalesce(normalize_vn_phone(p_phone), '')) >= 9 and c.phone_normalized = normalize_vn_phone(p_phone))
      or (nullif(lower(btrim(coalesce(p_email, ''))), '') is not null and c.email_normalized = lower(btrim(p_email)))
    )
  order by c.created_at, c.id
  limit 1;
$$;
revoke all on function find_contact_for(uuid, text, text) from public, anon, authenticated;

create or replace function link_lead_to_contact()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_contact uuid;
begin
  if new.contact_id is not null then
    if new.account_id is null then
      select account_id into new.account_id from crm_contacts where id = new.contact_id;
    end if;
    return new;
  end if;
  if coalesce(new.status::text, '') = 'SPAM' then
    return new;
  end if;
  if char_length(coalesce(normalize_vn_phone(new.phone), '')) < 9 and nullif(btrim(coalesce(new.email, '')), '') is null then
    return new;
  end if;
  v_contact := find_contact_for(new.website_id, new.phone, new.email);
  if v_contact is null then
    insert into crm_contacts (organization_id, website_id, full_name, phone, email, created_by)
    values (
      new.organization_id,
      new.website_id,
      left(coalesce(nullif(btrim(new.full_name), ''), 'Khách chưa rõ tên'), 160),
      nullif(left(btrim(coalesce(new.phone, '')), 40), ''),
      nullif(left(btrim(coalesce(new.email, '')), 254), ''),
      new.created_by
    )
    returning id into v_contact;
  else
    -- Fill what the record is missing (first visit left only an email, say).
    update crm_contacts
    set phone = coalesce(nullif(btrim(phone), ''), nullif(left(btrim(coalesce(new.phone, '')), 40), '')),
        email = coalesce(nullif(btrim(email), ''), nullif(left(btrim(coalesce(new.email, '')), 254), ''))
    where id = v_contact
      and ((nullif(btrim(phone), '') is null and char_length(coalesce(normalize_vn_phone(new.phone), '')) >= 9)
        or (nullif(btrim(email), '') is null and nullif(btrim(coalesce(new.email, '')), '') is not null));
  end if;
  new.contact_id := v_contact;
  if new.account_id is null then
    select account_id into new.account_id from crm_contacts where id = v_contact;
  end if;
  return new;
end;
$$;
revoke all on function link_lead_to_contact() from public, anon, authenticated;

drop trigger if exists link_lead_to_contact on form_submissions;
create trigger link_lead_to_contact
  before insert on form_submissions
  for each row execute function link_lead_to_contact();

-- Back-fill: oldest request first, so the first visit creates the contact and
-- later ones attach to it.
do $$
declare
  r record;
  v_contact uuid;
begin
  for r in
    select id, organization_id, website_id, full_name, phone, email, created_by
    from form_submissions
    where contact_id is null
      and coalesce(status::text, '') <> 'SPAM'
      and (char_length(coalesce(normalize_vn_phone(phone), '')) >= 9 or nullif(btrim(coalesce(email, '')), '') is not null)
    order by coalesce(submitted_at, created_at), id
  loop
    v_contact := find_contact_for(r.website_id, r.phone, r.email);
    if v_contact is null then
      insert into crm_contacts (organization_id, website_id, full_name, phone, email, created_by, created_at)
      select r.organization_id, r.website_id,
             left(coalesce(nullif(btrim(r.full_name), ''), 'Khách chưa rõ tên'), 160),
             nullif(left(btrim(coalesce(r.phone, '')), 40), ''),
             nullif(left(btrim(coalesce(r.email, '')), 254), ''),
             r.created_by,
             coalesce(s.submitted_at, s.created_at)
      from form_submissions s where s.id = r.id
      returning id into v_contact;
    end if;
    update form_submissions set contact_id = v_contact where id = r.id;
  end loop;
end $$;

comment on table crm_accounts is 'Business customers (công ty khách hàng): MST unique per website. RLS: policies/0027.';
comment on table crm_contacts is 'People (khách hàng / người liên hệ). New requests auto-link by phone/email (trigger link_lead_to_contact). RLS: policies/0027.';
