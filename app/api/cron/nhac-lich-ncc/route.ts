import { NextResponse, type NextRequest } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { getLeadDatabaseEnv } from '@/shared/env'
import { runSupplierSheets } from '@/lib/supplier-sheets/run'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

/**
 * Nhắc lịch nhà cung cấp, 07:00 giờ VN (VPS crontab, lib/ai-hub/schedules.json):
 * reads the suppliers' overview sheets, compares with yesterday, and tells the
 * Telegram group about new dates, changed prices and tours running out of
 * dates. Never changes the website or the sheets.
 * Auth: `Authorization: Bearer $CRON_SECRET` (same secret as the other jobs).
 * Answers only counts, never names or prices.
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
  const db = getLeadDatabaseEnv()
  if (!db) return NextResponse.json({ ok: false, error: 'Thiếu cấu hình database' }, { status: 503 })
  try {
    const result = await runSupplierSheets(db.websiteId)
    return NextResponse.json(result ? { ok: true, ...result } : { ok: true, read: 0, skipped: 'Chưa chạy SQL 0071' })
  } catch (error) {
    console.error('[nhac-lich-ncc] run failed', error instanceof Error ? error.message : error)
    return NextResponse.json({ ok: false, error: 'Không chạy được lượt nhắc lịch' }, { status: 500 })
  }
}
