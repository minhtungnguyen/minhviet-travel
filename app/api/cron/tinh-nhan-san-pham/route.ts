import { NextResponse, type NextRequest } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { timingSafeEqual } from 'node:crypto'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getLeadDatabaseEnv } from '@/shared/env'
import { refreshProductTags } from '@/lib/product-tags/run'

export const dynamic = 'force-dynamic'

/**
 * Tính lại nhãn "Được đặt nhiều / Được quan tâm nhiều / Xem nhiều" mỗi đêm
 * (.github/workflows/tinh-nhan-san-pham.yml, 01:30 giờ VN).
 * Auth: `Authorization: Bearer $CRON_SECRET`, same secret as nhắc việc.
 * Answers only counts, never product numbers or visitor data.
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
    const result = await refreshProductTags(getAdminSupabaseClient() as unknown as SupabaseClient, db.websiteId)
    return NextResponse.json({ ok: true, ...result })
  } catch (error) {
    console.error('[tinh-nhan-san-pham] failed', error instanceof Error ? error.message : error)
    return NextResponse.json({ ok: false, error: 'Không tính được nhãn' }, { status: 500 })
  }
}
