-- 0039_lead_reminders.sql
-- Purpose (CRM tháng 1, PR 5): remember which deadline a "sắp đến hạn"
-- alert was already sent for, so the reminder job (app/api/cron/nhac-viec-khach)
-- alerts once per deadline even if it runs every 15 minutes. Changing the
-- deadline (new next_action_due_at) makes the lead eligible again.
--
-- Written only by the server with the service role. Additive only.
--
-- Rollback:
--   alter table form_submissions drop column if exists next_action_reminded_for;

alter table form_submissions
  add column if not exists next_action_reminded_for timestamptz;
