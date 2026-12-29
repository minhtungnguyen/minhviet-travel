import { NextResponse, type NextRequest } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { runDailyPost } from '@/lib/share-kit/daily-telegram'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

/**
 * Nhắc đăng bài mạng xã hội, 08:00 giờ VN (VPS crontab, lib/ai-hub/schedules.json):
 * one story a day to the approver's Telegram. This job never posts to a social network; people do.
 * A story goes out at most once a day however often this is called.
 * Auth: `Authorization: Bearer $CRON_SECRET` (same secret as the other jobs).
 */
function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) return false
  const got = Buffer.from(req.headers.get('authorization') ?? '')
  const want = Buffer.from(`Bearer ${secret}`)
  return got.length === want.length && timingSafeEqual(got, want)
}

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ ok: false, error: 'CRON_SECRET chưa được cấu hình' }, { status: 503 })
  if (!authorized(req)) return NextResponse.json({ ok: false }, { status: 401 })
  try {
    return NextResponse.json({ ok: true, ...(await runDailyPost()) })
  } catch (error) {
    console.error('[nhac-dang-bai] run failed', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ ok: false, error: 'Không gửi được tin nhắc đăng bài' }, { status: 500 })
  }
}
