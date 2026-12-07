-- 0023_lead_interactions_policies.sql
-- RLS for lead_interactions (migrations/0036). A staff member sees and adds
-- timeline entries only for leads they can see: the EXISTS below runs with
-- the caller's rights, so form_submissions' own RLS (policies/0022: own /
-- team / all) decides. Entries are append-only: no UPDATE or DELETE policy,
-- and created_by must be the caller.
--
-- Idempotent. Rollback:
--   drop policy if exists "staff_read_lead_interactions" on lead_interactions;
--   drop policy if exists "staff_insert_lead_interactions" on lead_interactions;

drop policy if exists "staff_read_lead_interactions" on lead_interactions;
drop policy if exists "staff_insert_lead_interactions" on lead_interactions;

create policy "staff_read_lead_interactions" on lead_interactions
  for select to authenticated
  using (
    auth_has_permission('forms.submission.read')
    and exists (select 1 from form_submissions s where s.id = lead_interactions.submission_id)
  );

create policy "staff_insert_lead_interactions" on lead_interactions
  for insert to authenticated
  with check (
    auth_has_permission('forms.submission.read')
    and created_by = (select auth.uid())
    and exists (select 1 from form_submissions s where s.id = lead_interactions.submission_id)
  );
