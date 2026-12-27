import 'server-only'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/shared/supabase/database.types'
import { getServiceRoleEnv } from '@/shared/env'

/**
 * Service-role client — bypasses RLS entirely. `import 'server-only'`
 * fails the build if any client component ever imports this file.
 *
 * Restricted to the documented exceptions where RLS structurally cannot
 * express the required check (docs/database/rls-policy-matrix.md):
 *   1. `modules/audit` — audit_logs/audit_log_changes have no INSERT
 *      policy for any authenticated role, by design (append-only,
 *      server-side-logger-only).
 *   2. The public form-submission route — form_submissions has no anon
 *      INSERT policy (master-prompt §12: no unrestricted public inserts
 *      into complex application tables); Zod validation, honeypot and
 *      idempotency checks run first, then this client writes the row.
 *   3. The public attraction-ticket booking route
 *      (app/api/v1/attraction-tickets/bookings/route.ts) — same shape as
 *      #2: attraction_orders has no anon INSERT policy
 *      (database/policies/0004_attraction_ticket_policies.sql), guest
 *      checkout is a required V1 feature (docs/mv-ticket/01-product-scope.md
 *      §5 "guest checkout"), Zod validation + the idempotency-key lookup
 *      run first (`AttractionBookingService#createGuestBooking`), then
 *      this client writes the row. Never used for reading/cancelling an
 *      existing order — those stay staff-only through the session client.
 *   4. The Media Library "where is this photo used?" check
 *      (modules/media/infrastructure/media-usage-finder.ts) — read-only,
 *      after MediaService checked the caller's media permission; it must see
 *      rows the caller cannot read (banners, drafts, Share Kit) so that a
 *      photo in use is never moved to the trash.
 *
 *   4. `lookupAuthEmails` (modules/access-control/infrastructure/
 *      auth-email-lookup.ts) — read-only email lookup by id.
 *   5. `SupabaseStaffAuthAdmin` + `activateInvitedProfile`
 *      (modules/access-control/infrastructure/staff-auth-admin.ts) — the
 *      "Nhân viên" screen: create a staff login + one-time set-password
 *      link, block/unblock sign-in when an account is locked, and flip
 *      INVITED → ACTIVE on the first password sign-in. Only called after
 *      `StaffAccountService` checked `user.manage` and the "not stronger
 *      than you" rule; profile/role rows themselves are still written
 *      with the session client so RLS applies.
 *   6. `readPipelineHistory` (modules/pipelines/infrastructure/
 *      pipeline-history.ts) — read-only step history (time, action,
 *      reason, actor display name) of ONE article / AI Import job for its
 *      Pipeline card, so a writer sees why a post was returned without
 *      holding `audit.read`; and `readLatestStepActions`, the latest
 *      step (sent for review / returned) of the items in "Việc của tôi".
 *      Called only after the items themselves were read through the
 *      session client (RLS + permission checked).
 *   7. The locked bucket `supplier-private` (migration 0054, owner
 *      15/12/2026): lib/suppliers/documents/files.ts (supplier rate sheets,
 *      contracts, brochures) and lib/ai-import/source-storage.ts (original
 *      AI Import files). The bucket has NO storage policy for signed-in
 *      roles on purpose; the server uploads / signs 5-minute links only
 *      after the permission check and after the document row was read
 *      through the session client (RLS policies/0036).
 *
 *   8. Duyệt bài qua Telegram (lib/ai-marketing/telegram/): a button press
 *      arrives from Telegram without a Supabase session. The webhook checks
 *      Telegram's secret, the signed link Telegram account → staff account,
 *      then loads that person's CURRENT permissions (shared/auth/load-actor.ts);
 *      `ContentService` still checks permission and website access.
 *
 *   9. Combo du lịch reading the supplier's Google Sheet
 *      (lib/scheduled-combos/sheet-sync-run.ts): a scheduled job has no
 *      signed-in user. Called after the CRON_SECRET check, or after
 *      `ScheduledComboService.canReadSheetNow` for the "Đọc ngay" button.
 *
 *  10. Xác thực 2 lớp (modules/access-control/infrastructure/
 *      two-factor-admin.ts): store the hash of a recovery code and remove
 *      two-factor after a lost phone. Called only after a valid TOTP code,
 *      a valid recovery code, or the SUPER_ADMIN check in `StaffAccountService`.
 *
 * Never use this client for an ordinary authenticated user's own action —
 * that goes through `getServerSupabaseClient()` so RLS remains the actual
 * gate, per docs/security/security-model.md's two-layer model.
 */
export function getAdminSupabaseClient() {
  const env = getServiceRoleEnv()
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
