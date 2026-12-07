-- 0038_lead_consent.sql
-- Purpose (CRM tháng 1, PR 4): proof of marketing consent from public forms.
-- Every public lead form now shows an UNTICKED box "Đồng ý nhận tin". When
-- the visitor ticks it, the lead keeps:
--   consent_marketing     true (column exists since 0011; false otherwise)
--   consent_marketing_at  when they agreed
--   consent_source        which form + page ("mice-form · https://…/mice")
--   consent_text          the exact sentence they saw next to the box
-- The sentence itself is editable in Admin → Cài đặt → Yêu cầu tư vấn
-- (PUBLIC setting leads.consent_marketing_text, read by the public site like
-- the other company facts: policies/0014).
--
-- Additive only; the site keeps saving leads before this is applied (the
-- repository retries without these columns).
--
-- Rollback:
--   alter table form_submissions drop constraint if exists form_submissions_consent_text_len_check;
--   alter table form_submissions
--     drop column if exists consent_marketing_at, drop column if exists consent_source,
--     drop column if exists consent_text;
--   delete from setting_definitions where key = 'leads.consent_marketing_text';

alter table form_submissions
  add column if not exists consent_marketing_at timestamptz,
  add column if not exists consent_source text,
  add column if not exists consent_text text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'form_submissions_consent_text_len_check') then
    alter table form_submissions
      add constraint form_submissions_consent_text_len_check check (
        (consent_source is null or char_length(consent_source) <= 500)
        and (consent_text is null or char_length(consent_text) <= 500)
      );
  end if;
end $$;

-- "Who may receive marketing" list for later campaigns (Phase 2).
create index if not exists form_submissions_consent_idx
  on form_submissions(website_id, consent_marketing_at desc)
  where consent_marketing;

insert into setting_definitions (key, namespace, value_type, default_value, description, is_secret, visibility)
values (
  'leads.consent_marketing_text',
  'leads',
  'STRING',
  '"Tôi đồng ý nhận thông tin ưu đãi và tour mới từ Minh Việt Travel qua email, Zalo hoặc điện thoại. Tôi có thể hủy bất cứ lúc nào."'::jsonb,
  'Câu hiển thị cạnh ô "Đồng ý nhận tin" ở mọi form tư vấn trên website (tối đa 500 ký tự). Câu khách đã thấy được lưu kèm từng yêu cầu.',
  false,
  'PUBLIC'
)
on conflict (key) do nothing;
