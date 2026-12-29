import { after, NextResponse, type NextRequest } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { getLeadDatabaseEnv } from '@/shared/env'
import { aiMarketingConfigured } from '@/lib/ai-marketing/claude'
import { notifyAiRunCrashed } from '@/lib/ai-hub/ops-alert'
import { planDailyRun, runDailyJobs } from '@/lib/ai-marketing/jobs'

export const dynamic = 'force-dynamic'

/**
 * Trợ lý truyền thông: the 06:00 run (VPS crontab, lib/ai-hub/schedules.json;
 * .github/workflows/tro-ly-truyen-thong.yml is the later second trigger).
 * Does nothing while "Chạy tự động" is off in Admin → Nội dung trang →
 * Trợ lý truyền thông AI. Queues today's drafts, answers at once, then
 * writes them one by one in the background; a topic without news is replaced
 * by the next one. Never publishes anything.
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
  if (!aiMarketingConfigured()) return NextResponse.json({ ok: true, queued: 0, skipped: 'Chưa có ANTHROPIC_API_KEY' })
  try {
    const plan = await planDailyRun(db.websiteId)
    if (plan.jobIds.length) after(() => runDailyJobs(db.websiteId, plan.jobIds))
    return NextResponse.json({ ok: true, queued: plan.jobIds.length, skipped: plan.skipped })
  } catch (error) {
    console.error('[tro-ly-truyen-thong] daily run failed', error instanceof Error ? error.message : error)
    await notifyAiRunCrashed('ai-marketing', error instanceof Error ? error.message : 'Lỗi không xác định')
    return NextResponse.json({ ok: false, error: 'Không lập được lượt soạn hôm nay' }, { status: 500 })
  }
}
