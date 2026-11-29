-- 0029_announcement_popup_fields.sql
-- Purpose: let Admin → Popup / Thông báo drive the site pop-up, which was
-- hard-coded in components/site/announcement-modal.tsx. The existing
-- `announcements` table (0009) only had one message line; the pop-up also
-- needs a title, a button label and the hotline switch.
-- Additive only; existing rows keep working (title falls back to "Thông báo").

alter table announcements
  add column if not exists title text,
  add column if not exists cta_label text,
  add column if not exists show_contacts boolean not null default true;
