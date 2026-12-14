import { NextResponse } from 'next/server'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getLeadDatabaseEnv } from '@/shared/env'
import { contactClickSchema } from '@/lib/attribution/contact-click'
import { getClientIp } from '@/lib/security/client-ip'
import { recordProductEngagement, requestFacts } from '@/lib/product-tags/record'

/**
 * Logs one press on a contact button (Zalo, Gọi, Messenger, Chỉ đường).
 * Sent with navigator.sendBeacon, so the visitor never waits for it and
 * the answer is never read: always 204, even on bad input or when the
 * database is not configured. Writes with the service role because
 * contact_click_events has no anon insert policy.
 */
const MAX_BODY_BYTES = 2000

export async function POST(request: Request) {
  try {
    const text = await request.text()
    if (text.length > MAX_BODY_BYTES) return new NextResponse(null, { status: 204 })
    const parsed = contactClickSchema.safeParse(JSON.parse(text))
    const db = getLeadDatabaseEnv()
    if (!parsed.success || !db) return new NextResponse(null, { status: 204 })

    const click = parsed.data
    const { error } = await getAdminSupabaseClient().from('contact_click_events').insert({
      website_id: db.websiteId,
      channel: click.channel,
      page_path: click.pagePath,
      page_title: click.pageTitle ?? null,
      first_channel: click.firstChannel ?? null,
      last_channel: click.lastChannel ?? null,
      session_id: click.sessionId ?? null,
    })
    if (error) console.warn('[contact-clicks] insert failed', error.code, error.message)
    // Pressed on a product page: one "quan tâm" for that product (migrations/0070),
    // once per visitor per day, never for bots or logged-in staff.
    await recordProductEngagement('interest', click.pagePath, requestFacts(request.headers, getClientIp(request.headers)))
  } catch {
    // malformed JSON or network error: a lost click is not worth an error page
  }
  return new NextResponse(null, { status: 204 })
}
