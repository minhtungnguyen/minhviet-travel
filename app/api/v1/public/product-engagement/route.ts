import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getClientIp } from '@/lib/security/client-ip'
import { createRateLimiter } from '@/lib/leads/spam-guard'
import { recordProductEngagement, requestFacts } from '@/lib/product-tags/record'

/**
 * One view of a product page, or one press on "Đặt vé" (leaves for the
 * ticket site), for the "Xem nhiều / Được quan tâm nhiều" tags
 * (migrations/0070). Sent with navigator.sendBeacon: always 204, the
 * answer is never read. The server decides which product the path is
 * about, counts each visitor once a day, and skips bots and logged-in staff.
 */
const MAX_BODY_BYTES = 1000
const bodySchema = z.object({ kind: z.enum(['view', 'interest']), path: z.string().min(1).max(500).startsWith('/') }).strict()
/** Generous: a real visitor opens a few dozen product pages an hour at most. */
const limiter = createRateLimiter([{ windowMs: 60 * 60 * 1000, max: 120 }])

export async function POST(request: Request) {
  try {
    const text = await request.text()
    if (text.length > MAX_BODY_BYTES) return new NextResponse(null, { status: 204 })
    const parsed = bodySchema.safeParse(JSON.parse(text))
    if (!parsed.success) return new NextResponse(null, { status: 204 })
    const ip = getClientIp(request.headers)
    if (ip && !limiter.allow(ip)) return new NextResponse(null, { status: 204 })
    await recordProductEngagement(parsed.data.kind, parsed.data.path, requestFacts(request.headers, ip))
  } catch {
    // malformed JSON or network error: a lost count is not worth an error page
  }
  return new NextResponse(null, { status: 204 })
}
