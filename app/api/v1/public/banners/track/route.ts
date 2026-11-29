import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@supabase/supabase-js'

/**
 * Counts a banner view or click (sent with navigator.sendBeacon from
 * components/promo/promo-banner-view.tsx). Always answers 204 so a
 * counting problem can never surface to a visitor. The database function
 * only counts banners that are live, and only touches the two counters.
 */
const bodySchema = z.object({ id: z.uuid(), kind: z.enum(['view', 'click']) })
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i

export async function POST(req: NextRequest) {
  const noContent = new NextResponse(null, { status: 204 })
  try {
    if (BOT.test(req.headers.get('user-agent') ?? '')) return noContent
    const parsed = bodySchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return noContent
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anonKey) return noContent
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    await client.rpc('track_promo_banner' as never, { p_id: parsed.data.id, p_kind: parsed.data.kind } as never)
  } catch {
    /* best effort */
  }
  return noContent
}
