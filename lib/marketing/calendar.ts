/**
 * "Lịch đăng" (AI Truyền thông PR1, 20/12/2026): one month grid showing
 * every web article and social post by day, in Vietnam time. Pure helpers,
 * no database: the page loads rows with the staff member's own session
 * (RLS decides what they see) and hands them here.
 *
 * Like the whiteboard calendar in a newsroom: each card is pinned on the
 * day it goes out, coloured by whether it is still waiting or already out.
 */

export type CalendarKind = 'web_scheduled' | 'web_published' | 'social_scheduled' | 'social_shared'

export type CalendarEvent = {
  id: string
  kind: CalendarKind
  title: string
  /** ISO time the item goes / went out. */
  at: string
  /** Facebook / Zalo / TikTok for social posts. */
  channel?: string
  href: string
}

export type CalendarDay = {
  /** YYYY-MM-DD in Vietnam time. */
  date: string
  day: number
  inMonth: boolean
  isToday: boolean
  events: CalendarEvent[]
}

export const CALENDAR_KIND_LABEL: Record<CalendarKind, string> = {
  web_scheduled: 'Web · hẹn giờ',
  web_published: 'Web · đã đăng',
  social_scheduled: 'MXH · hẹn đăng',
  social_shared: 'MXH · đã đăng',
}

const VN_OFFSET_MS = 7 * 3600_000
const pad = (n: number) => String(n).padStart(2, '0')

/** YYYY-MM-DD of an instant, in Vietnam time. */
export function vnDateKey(iso: string | Date): string {
  const d = new Date(new Date(iso).getTime() + VN_OFFSET_MS)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** "2026-12" from ?thang=, else the current Vietnam month. */
export function parseMonth(value: unknown, now: Date): { year: number; month: number } {
  if (typeof value === 'string') {
    const m = /^(\d{4})-(\d{2})$/.exec(value)
    if (m) {
      const year = Number(m[1])
      const month = Number(m[2])
      if (year >= 2020 && year <= 2100 && month >= 1 && month <= 12) return { year, month }
    }
  }
  const [y, mo] = vnDateKey(now).split('-').map(Number)
  return { year: y, month: mo }
}

export const monthParam = (year: number, month: number) => `${year}-${pad(month)}`

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta
  return { year: Math.floor(total / 12), month: (total % 12) + 1 }
}

/** UTC instants bounding the grid (Monday before the 1st … Sunday after the last day), for the queries. */
export function gridRange(year: number, month: number): { from: string; to: string } {
  const first = new Date(Date.UTC(year, month - 1, 1))
  const lead = (first.getUTCDay() + 6) % 7 // Monday = 0
  const start = Date.UTC(year, month - 1, 1 - lead) - VN_OFFSET_MS
  const last = new Date(Date.UTC(year, month, 0))
  const trail = 6 - ((last.getUTCDay() + 6) % 7)
  const end = Date.UTC(year, month - 1, last.getUTCDate() + trail + 1) - VN_OFFSET_MS
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString() }
}

/** Weeks (Monday first) of the month, each day carrying its events sorted by time. */
export function buildMonthGrid(year: number, month: number, events: CalendarEvent[], now: Date): CalendarDay[][] {
  const byDay = new Map<string, CalendarEvent[]>()
  for (const e of events) {
    if (Number.isNaN(new Date(e.at).getTime())) continue
    const key = vnDateKey(e.at)
    byDay.set(key, [...(byDay.get(key) ?? []), e])
  }
  const today = vnDateKey(now)
  const first = new Date(Date.UTC(year, month - 1, 1))
  const lead = (first.getUTCDay() + 6) % 7
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const cells = Math.ceil((lead + daysInMonth) / 7) * 7
  const weeks: CalendarDay[][] = []
  for (let i = 0; i < cells; i++) {
    const d = new Date(Date.UTC(year, month - 1, 1 - lead + i))
    const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
    const dayEvents = (byDay.get(date) ?? []).sort((a, b) => a.at.localeCompare(b.at))
    if (i % 7 === 0) weeks.push([])
    weeks[weeks.length - 1].push({ date, day: d.getUTCDate(), inMonth: d.getUTCMonth() === month - 1, isToday: date === today, events: dayEvents })
  }
  return weeks
}

/** A published article is "hẹn giờ" while its date is still ahead. */
export function articleKind(publishedAt: string, now: Date): CalendarKind {
  return new Date(publishedAt).getTime() > now.getTime() ? 'web_scheduled' : 'web_published'
}

/** Count per kind for the legend. */
export function countByKind(events: CalendarEvent[]): Record<CalendarKind, number> {
  const out: Record<CalendarKind, number> = { web_scheduled: 0, web_published: 0, social_scheduled: 0, social_shared: 0 }
  for (const e of events) out[e.kind] += 1
  return out
}

/** "09:30" in Vietnam time. */
export function vnTime(iso: string): string {
  const d = new Date(new Date(iso).getTime() + VN_OFFSET_MS)
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

/** "2026-12-24T09:30" typed in a datetime-local box (Vietnam time) → ISO instant; null when empty or invalid. */
export function vnLocalToIso(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim())
  if (!m) return null
  const [y, mo, d, h, mi] = m.slice(1).map(Number)
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null
  const t = Date.UTC(y, mo - 1, d, h, mi) - VN_OFFSET_MS
  const back = new Date(t + VN_OFFSET_MS)
  if (back.getUTCDate() !== d) return null
  return new Date(t).toISOString()
}

/** ISO instant → "2026-12-24T09:30" for a datetime-local box, in Vietnam time. */
export function isoToVnLocal(iso: string): string {
  if (!iso || Number.isNaN(new Date(iso).getTime())) return ''
  return `${vnDateKey(iso)}T${vnTime(iso)}`
}

/** An approved social post whose time has passed and is still not marked "Đã đăng". */
export const isOverdue = (scheduledAt: string, now: Date) => Boolean(scheduledAt) && new Date(scheduledAt).getTime() < now.getTime()
