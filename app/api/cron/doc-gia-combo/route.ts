import { revalidatePath, revalidateTag } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { getLeadDatabaseEnv } from '@/shared/env'
import { SCHEDULED_COMBOS_TAG } from '@/lib/scheduled-combos/public'
import { syncComboSheets } from '@/lib/scheduled-combos/sheet-sync-run'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

/**
 * Combo du lịch: reads the suppliers' Google Sheets every 15 minutes
 * (scripts/vps/doc-gia-combo.sh; .github/workflows/doc-gia-combo.yml is the spare). Only combos switched on in Admin →
 * Combo du lịch are read; the sheets themselves are never written to.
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
  const db = getLeadDatabaseEnv()
  if (!db) return NextResponse.json({ ok: false, error: 'Thiếu cấu hình database' }, { status: 503 })
  try {
    const outcomes = await syncComboSheets(db.websiteId)
    if (!outcomes) return NextResponse.json({ ok: true, read: 0, skipped: 'Chưa chạy SQL 0058' })
    // Unchanged sheet: the pages pick up the new "checked at" time by themselves within 5 minutes.
    if (outcomes.some((o) => o.ok && !o.unchanged)) {
      revalidateTag(SCHEDULED_COMBOS_TAG, { expire: 0 })
      revalidatePath('/combo', 'layout')
    }
    // A sheet that cannot be read is reported on Telegram and in Admin. The answer
    // is public in the GitHub log, so it carries numbers only.
    return NextResponse.json({ ok: true, read: outcomes.filter((o) => o.ok).length, failed: outcomes.filter((o) => !o.ok).length })
  } catch (error) {
    console.error('[combo-sheet] run failed', error instanceof Error ? error.message : error)
    return NextResponse.json({ ok: false, error: 'Không đọc được bảng giá combo' }, { status: 500 })
  }
}
