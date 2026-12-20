import Link from 'next/link'
import { CALENDAR_KIND_LABEL, countByKind, monthParam, shiftMonth, vnDateKey, vnTime, type CalendarDay, type CalendarEvent, type CalendarKind } from '@/lib/marketing/calendar'
import type { WaitingItem } from '@/app/admin/lich-dang/load'
import { cn } from '@/lib/utils'

const KIND_STYLE: Record<CalendarKind, string> = {
  web_scheduled: 'bg-sky-50 text-sky-900 ring-sky-200',
  web_published: 'bg-emerald-50 text-emerald-900 ring-emerald-200',
  social_scheduled: 'bg-amber-50 text-amber-900 ring-amber-200',
  social_shared: 'bg-violet-50 text-violet-900 ring-violet-200',
}
const DOT: Record<CalendarKind, string> = { web_scheduled: 'bg-sky-500', web_published: 'bg-emerald-500', social_scheduled: 'bg-amber-500', social_shared: 'bg-violet-500' }
const WEEKDAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN']
const MAX_PER_DAY = 4

type Props = {
  year: number
  month: number
  weeks: CalendarDay[][]
  events: CalendarEvent[]
  webWaiting: WaitingItem[]
  socialWaiting: WaitingItem[]
  shareKitReady: boolean
  sees: { articles: boolean; social: boolean }
}

function EventChip({ e }: { e: CalendarEvent }) {
  return (
    <Link
      href={e.href}
      title={`${CALENDAR_KIND_LABEL[e.kind]} · ${vnTime(e.at)} · ${e.title}`}
      className={cn('block truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 hover:brightness-95', KIND_STYLE[e.kind])}
    >
      <span className="tabular-nums">{vnTime(e.at)}</span> {e.channel ? `${e.channel}: ` : ''}
      {e.title}
    </Link>
  )
}

function WaitingList({ title, items, empty }: { title: string; items: WaitingItem[]; empty: string }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-bold text-foreground">
        {title} ({items.length})
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {items.slice(0, 15).map((i) => (
            <li key={i.id} className="text-sm">
              <Link href={i.href} className="font-medium text-foreground hover:text-mv-journey-blue hover:underline">
                {i.title}
              </Link>
              <span className="text-muted-foreground"> · {i.note}</span>
            </li>
          ))}
          {items.length > 15 && <li className="text-sm text-muted-foreground">… và {items.length - 15} bài khác</li>}
        </ul>
      )}
    </section>
  )
}

export function MarketingCalendarView({ year, month, weeks, events, webWaiting, socialWaiting, shareKitReady, sees }: Props) {
  const prev = shiftMonth(year, month, -1)
  const next = shiftMonth(year, month, 1)
  const counts = countByKind(events.filter((e) => vnDateKey(e.at).startsWith(`${monthParam(year, month)}-`)))
  const kinds: CalendarKind[] = [...(sees.articles ? (['web_scheduled', 'web_published'] as const) : []), ...(sees.social ? (['social_scheduled', 'social_shared'] as const) : [])]

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Lịch đăng</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Bài web và bài mạng xã hội theo ngày (giờ Việt Nam). Bài web đặt “Ngày đăng” ở tương lai sẽ tự lên web đúng giờ. Bài mạng xã hội vẫn do nhân viên đăng tay từ{' '}
          <Link href="/admin/chia-se?tab=cho-dang" className="font-semibold text-mv-journey-blue hover:underline">
            Chia sẻ MXH
          </Link>
          , rồi bấm “Đã đăng”. Trang này chỉ để xem.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={`/admin/lich-dang?thang=${monthParam(prev.year, prev.month)}`} className="rounded-full bg-card px-3 py-1.5 text-sm font-semibold ring-1 ring-border hover:bg-secondary" aria-label="Tháng trước">
            ‹
          </Link>
          <h2 className="min-w-36 text-center text-lg font-bold text-foreground">
            Tháng {month}/{year}
          </h2>
          <Link href={`/admin/lich-dang?thang=${monthParam(next.year, next.month)}`} className="rounded-full bg-card px-3 py-1.5 text-sm font-semibold ring-1 ring-border hover:bg-secondary" aria-label="Tháng sau">
            ›
          </Link>
          <Link href="/admin/lich-dang" className="ml-1 text-sm font-semibold text-mv-journey-blue hover:underline">
            Tháng này
          </Link>
        </div>
        <ul className="flex flex-wrap gap-3 text-sm" aria-label="Chú thích">
          {kinds.map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <span className={cn('size-2.5 rounded-full', DOT[k])} />
              {CALENDAR_KIND_LABEL[k]} ({counts[k]})
            </li>
          ))}
        </ul>
      </div>

      {sees.social && !shareKitReady && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Bộ chia sẻ MXH chưa bật trên cơ sở dữ liệu này, lịch chỉ hiện bài web.</p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[760px] table-fixed border-collapse">
          <thead>
            <tr>
              {WEEKDAYS.map((d) => (
                <th key={d} className="border-b border-border px-2 py-2 text-left text-xs font-semibold text-muted-foreground">
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0].date}>
                {week.map((d) => (
                  <td key={d.date} className={cn('h-28 border-b border-r border-border p-1.5 align-top last:border-r-0', !d.inMonth && 'bg-muted/40')}>
                    <div className={cn('mb-1 text-xs font-semibold', d.isToday ? 'inline-flex size-6 items-center justify-center rounded-full bg-mv-journey-blue text-white' : d.inMonth ? 'text-foreground' : 'text-muted-foreground')}>
                      {d.day}
                    </div>
                    <div className="space-y-1">
                      {d.events.slice(0, MAX_PER_DAY).map((e) => (
                        <EventChip key={e.id} e={e} />
                      ))}
                      {d.events.length > MAX_PER_DAY && <p className="px-1 text-[11px] text-muted-foreground">+{d.events.length - MAX_PER_DAY} bài khác</p>}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {sees.social && <WaitingList title="Bài MXH đã duyệt, chờ đăng tay" items={socialWaiting} empty="Không có bài nào chờ đăng." />}
        {sees.articles && <WaitingList title="Bài web đã duyệt, chưa đăng" items={webWaiting} empty="Không có bài nào." />}
      </div>
      <p className="text-xs text-muted-foreground">Bài mạng xã hội đã duyệt có thể đặt “Giờ hẹn đăng” trong Chia sẻ MXH; bài quá giờ mà chưa bấm “Đánh dấu đã đăng” hiện chữ “Trễ hẹn”.</p>
    </div>
  )
}
