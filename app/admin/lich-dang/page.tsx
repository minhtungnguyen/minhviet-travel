import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { MarketingCalendarView } from '@/components/admin/marketing-calendar/marketing-calendar-view'
import { loadCalendar } from '@/app/admin/lich-dang/load'
import { buildMonthGrid, gridRange, parseMonth } from '@/lib/marketing/calendar'

export const metadata: Metadata = { title: 'Lịch đăng | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

/**
 * Lịch đăng (AI Truyền thông PR1): read-only month view of web articles
 * (đã đăng / hẹn giờ) and social posts already posted, plus what is
 * approved and still waiting. Giờ hẹn cho bài MXH comes with PR2.
 */
export default async function MarketingCalendarPage({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const actor = await resolveActor()
  const articles = hasPermission(actor, 'content.article.read')
  const social = hasPermission(actor, 'share_kit.create') || hasPermission(actor, 'share_kit.approve')
  if (!articles && !social) return <AdminUnauthorized />
  const now = new Date()
  const { year, month } = parseMonth((await searchParams).thang, now)
  const data = await loadCalendar(gridRange(year, month), now, { articles, social })
  return (
    <MarketingCalendarView
      year={year}
      month={month}
      weeks={buildMonthGrid(year, month, data.events, now)}
      events={data.events}
      webWaiting={data.webWaiting}
      socialWaiting={data.socialWaiting}
      shareKitReady={data.shareKitReady}
      sees={{ articles, social }}
    />
  )
}
