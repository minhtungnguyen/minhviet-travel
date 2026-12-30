import { addDays } from '@/lib/group-tours/derive'
import { daysBetween, lastDate, REMIND_DAYS_DEFAULT, REMIND_DAYS_LAST, type PriceSheet } from '@/lib/supplier-sheets/model'

/**
 * "Sắp hết lịch". Counted per PROGRAMME, not per supplier: one supplier runs
 * Thượng Hải to December while its Hong Kong dates end in March, and only the
 * programme that is running out needs new dates. Pure, tested.
 */
export type RunningOut = {
  key: string
  source: 'WEB' | 'SHEET'
  supplierId?: string
  supplierName: string
  name: string
  lastDate: string
  daysLeft: number
  /** First call is this many days before the last date. */
  remindDays: number
  href: string
  /** A price table without an end date, unchanged for this many days: ask whether it still holds. */
  unchangedDays?: number
}

/** "Đến khi có thông báo mới" (owner 31/12/2026): asked again every so many days without a change. */
export const CONFIRM_DAYS = 90

export type WebTour = { id: string; name: string; supplierId?: string; supplierName?: string; lastDate?: string; recurrence?: { endDate?: string } | null }

export const NO_SUPPLIER = 'Chưa gắn nhà cung cấp'

export function runningOut(tours: WebTour[], sheets: PriceSheet[], supplierNames: Record<string, string>, today: string): RunningOut[] {
  const daysFor = (supplierId?: string) => Math.max(0, ...sheets.filter((s) => s.supplierId === supplierId && s.enabled).map((s) => s.remindDays)) || REMIND_DAYS_DEFAULT
  const items: RunningOut[] = []
  const add = (item: Omit<RunningOut, 'daysLeft'>) => {
    const daysLeft = daysBetween(today, item.lastDate)
    if (daysLeft <= item.remindDays) items.push({ ...item, daysLeft })
  }

  for (const t of tours) {
    // "Hàng ngày / hàng tuần" without an end never runs out.
    if (t.recurrence && !t.recurrence.endDate) continue
    const last = [t.lastDate, t.recurrence?.endDate].filter((d): d is string => Boolean(d)).sort().at(-1)
    if (last) add({ key: `tour:${t.id}`, source: 'WEB', supplierId: t.supplierId, supplierName: t.supplierName ?? NO_SUPPLIER, name: t.name, lastDate: last, remindDays: daysFor(t.supplierId), href: `/admin/tour-ghep/${t.id}` })
  }
  for (const s of sheets) {
    if (!s.enabled) continue
    const tables = new Map((s.programs ?? []).flatMap((p) => (p.daily ? [[p.tab, p.daily.table] as const] : [])))
    const open: string[] = []
    for (const [tab, table] of tables) {
      const name = tab ?? s.label ?? 'tour hằng ngày'
      if (!table.validTo) open.push(name)
      else if (table.validTo >= today) add({ key: `sheet:${s.id}:bang ${tab ?? ''}`, source: 'SHEET', supplierId: s.supplierId, supplierName: supplierNames[s.supplierId] ?? '', name: `Bảng giá ${name}`, lastDate: table.validTo, remindDays: s.remindDays, href: `/admin/nha-cung-cap/${s.supplierId}` })
    }
    const since = [s.changedAt, s.createdAt].filter((d): d is string => Boolean(d)).sort().at(-1)?.slice(0, 10)
    const rounds = since ? Math.floor(daysBetween(since, today) / CONFIRM_DAYS) : 0
    if (open.length && rounds > 0) {
      // lastDate moves on with every round, so each round is said once.
      items.push({ key: `sheet:${s.id}:xac nhan`, source: 'SHEET', supplierId: s.supplierId, supplierName: supplierNames[s.supplierId] ?? '', name: `Bảng giá ${open.join(', ')}`, lastDate: addDays(since!, rounds * CONFIRM_DAYS), daysLeft: 0, remindDays: s.remindDays, href: `/admin/nha-cung-cap/${s.supplierId}`, unchangedDays: daysBetween(since!, today) })
    }
    for (const p of s.programs ?? []) {
      const last = lastDate(p)
      // Programmes that ended long ago stay in many sheets: not a reason to call.
      if (last && last >= today) add({ key: `sheet:${s.id}:${p.key}`, source: 'SHEET', supplierId: s.supplierId, supplierName: supplierNames[s.supplierId] ?? '', name: [p.name, p.duration].filter(Boolean).join(' '), lastDate: last, remindDays: s.remindDays, href: `/admin/nha-cung-cap/${s.supplierId}` })
    }
  }
  return items.sort((a, b) => a.lastDate.localeCompare(b.lastDate) || a.name.localeCompare(b.name, 'vi'))
}

/** Which call an item is at: first (45), last (15), or run out (0, web only). */
export const stepOf = (item: Pick<RunningOut, 'daysLeft' | 'remindDays'>) => (item.daysLeft < 0 ? 0 : item.daysLeft <= REMIND_DAYS_LAST ? REMIND_DAYS_LAST : item.remindDays)

export type SentReminder = { itemKey: string; lastDate: string; days: number }

/** Each step is said once; a new last date starts over. A bigger number of days set later does not repeat the first call. */
export function dueReminders(items: RunningOut[], sent: SentReminder[]): RunningOut[] {
  return items.filter((i) => !sent.some((s) => s.itemKey === i.key && s.lastDate === i.lastDate && (stepOf(i) > REMIND_DAYS_LAST ? s.days > REMIND_DAYS_LAST : s.days === stepOf(i))))
}

/** Rows older than this can no longer match anything. */
export const forgetBefore = (today: string) => addDays(today, -400)
