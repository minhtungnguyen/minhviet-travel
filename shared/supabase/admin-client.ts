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
