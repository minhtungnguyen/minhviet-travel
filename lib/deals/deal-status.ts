import type { Deal } from '@/modules/content/schemas/deal.schema'

export type DealState = 'upcoming' | 'active' | 'ended'

/** Where a deal sits right now. Pure, so the server render and the countdown agree. */
export function dealState(deal: Pick<Deal, 'startsAt' | 'endsAt'>, now: Date = new Date()): DealState {
  if (new Date(deal.endsAt).getTime() <= now.getTime()) return 'ended'
  if (deal.startsAt && new Date(deal.startsAt).getTime() > now.getTime()) return 'upcoming'
  return 'active'
}

export type Countdown = { days: number; hours: number; minutes: number; seconds: number; totalMs: number }

export function countdownTo(target: string | Date, now: Date = new Date()): Countdown {
  const totalMs = Math.max(0, new Date(target).getTime() - now.getTime())
  const totalSeconds = Math.floor(totalMs / 1000)
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    totalMs,
  }
}

/** "Còn 3 ngày", "Còn 5 giờ", "Kết thúc hôm nay". Used where a ticking clock would be noise. */
export function remainingLabel(endsAt: string, now: Date = new Date()): string {
  const c = countdownTo(endsAt, now)
  if (c.totalMs === 0) return 'Đã kết thúc'
  if (c.days >= 1) return `Còn ${c.days} ngày`
  if (c.hours >= 1) return `Còn ${c.hours} giờ`
  return `Còn ${Math.max(1, c.minutes)} phút`
}

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })

export function formatDealDate(iso: string): string {
  return dateFormatter.format(new Date(iso))
}

/**
 * Order on the board: running deals ending soonest first (featured on top),
 * then upcoming by start date; ended deals newest-ended first.
 */
export function compareDeals<T extends { deal: Deal; isFeatured: boolean }>(a: T, b: T, now: Date = new Date()): number {
  const sa = dealState(a.deal, now)
  const sb = dealState(b.deal, now)
  const rank = { active: 0, upcoming: 1, ended: 2 } as const
  if (rank[sa] !== rank[sb]) return rank[sa] - rank[sb]
  if (sa === 'ended') return b.deal.endsAt.localeCompare(a.deal.endsAt)
  if (a.isFeatured !== b.isFeatured) return Number(b.isFeatured) - Number(a.isFeatured)
  if (sa === 'upcoming') return (a.deal.startsAt ?? '').localeCompare(b.deal.startsAt ?? '')
  return a.deal.endsAt.localeCompare(b.deal.endsAt)
}
