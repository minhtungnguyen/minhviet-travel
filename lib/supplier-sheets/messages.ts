import { escapeTelegramHtml as e } from '@/lib/telegram'
import { packMessages } from '@/lib/ai-marketing/telegram/card'
import type { ProgramChange, SheetDeparture, ValueChange } from '@/lib/supplier-sheets/model'
import type { RunningOut } from '@/lib/supplier-sheets/reminders'

/** Tin gửi nhóm Telegram "Nhắc lịch nhà cung cấp". Pure, tested. */
const PROGRAMS_MAX = 12
const DATES_MAX = 24
const REMINDERS_MAX = 40

const money = (v?: number) => (v === undefined ? 'chưa có' : `${v.toLocaleString('vi-VN')}đ`)
const link = (url: string, text: string) => `<a href="${e(url).replace(/"/g, '&quot;')}">${e(text)}</a>`

/** ["2027-07-02", "2027-07-09", "2027-08-06"] → "02, 09/07; 06/08" with the year when it is not this one. */
export function dateList(dates: string[], today: string): string {
  const months = new Map<string, string[]>()
  for (const d of [...dates].sort().slice(0, DATES_MAX)) months.set(d.slice(0, 7), [...(months.get(d.slice(0, 7)) ?? []), d.slice(8)])
  const text = [...months].map(([m, days]) => `${days.join(', ')}/${m.slice(5)}${m.slice(0, 4) === today.slice(0, 4) ? '' : `/${m.slice(0, 4)}`}`).join('; ')
  return dates.length > DATES_MAX ? `${text} và ${dates.length - DATES_MAX} ngày nữa` : text
}

const range = (values: number[]) => (values.length === 0 ? 'chưa có' : Math.min(...values) === Math.max(...values) ? money(values[0]) : `${money(Math.min(...values))} đến ${money(Math.max(...values))}`)
const pick = (list: SheetDeparture[], f: 'price' | 'com') => list.flatMap((d) => d[f] ?? [])

function valueLines(label: string, changes: ValueChange[], today: string) {
  return changes.map((c) => `${label}: ${money(c.from)} → <b>${money(c.to)}</b> (${dateList(c.dates, today)})`)
}

export function programLines(c: ProgramChange, today: string): string {
  const title = `<b>${e([c.name, c.duration].filter(Boolean).join(' '))}</b>`
  if (c.kind === 'GONE') return `➖ ${title}\nKhông còn trong bảng${c.removed.length ? ` (${dateList(c.removed, today)})` : ''}. Kiểm tra lại trước khi bán.`
  const lines = [`${c.kind === 'NEW' ? '🆕 Chương trình mới:' : '✏️'} ${title}`]
  lines.push(...(c.lines ?? []).map((l) => `💰 ${e(l)}`))
  if (c.added.length) lines.push(`➕ ${c.added.length} ngày mới: ${dateList(c.added.map((d) => d.date), today)}`, `   Giá bán ${range(pick(c.added, 'price'))}, Com ${range(pick(c.added, 'com'))}`)
  if (c.removed.length) lines.push(`➖ Bỏ ${c.removed.length} ngày: ${dateList(c.removed, today)}`)
  lines.push(...valueLines('💰 Giá bán', c.prices, today), ...valueLines('🤝 Com', c.coms, today))
  if (c.transport) lines.push(`🚍 Phương tiện, giờ đi: ${e(c.transport)}`)
  if (c.note) lines.push(`📝 Ghi chú: ${e(c.note)}`)
  if (c.newLinks.length) lines.push(`📄 ${`${c.lines ? 'Trang' : 'File'} chương trình${c.kind === 'NEW' ? '' : ' mới'}`}: ${c.newLinks.slice(0, 4).map((l, i) => link(l, c.newLinks.length > 1 ? `file ${i + 1}` : 'mở file')).join(', ')}`)
  return lines.join('\n')
}

export function changeMessages(supplierName: string, changes: ProgramChange[], today: string, adminUrl: string): string[] {
  // New programmes first: those need a file downloaded.
  const order = { NEW: 0, CHANGED: 1, GONE: 2 }
  const sorted = [...changes].sort((a, b) => order[a.kind] - order[b.kind])
  const needsImport = changes.some((c) => !c.lines && (c.kind === 'NEW' || c.newLinks.length))
  return packMessages([
    `📋 <b>${e(supplierName)}</b> vừa cập nhật bảng: ${changes.length} chương trình thay đổi.`,
    ...sorted.slice(0, PROGRAMS_MAX).map((c) => programLines(c, today)),
    ...(changes.length > PROGRAMS_MAX ? [`Còn ${changes.length - PROGRAMS_MAX} chương trình nữa, xem trong hồ sơ.`] : []),
    `${needsImport ? 'Việc cần làm: tải file chương trình, đưa vào Nhập bằng AI.\n' : ''}🔗 ${adminUrl}`,
  ])
}

const vnDate = (iso: string) => iso.split('-').reverse().join('/')
const left = (r: RunningOut) => (r.daysLeft < 0 ? 'đã hết lịch' : r.daysLeft === 0 ? 'ngày cuối là hôm nay' : `còn ${r.daysLeft} ngày`)

export function reminderMessages(all: RunningOut[], siteUrl: string): string[] {
  const ask = all.filter((i) => i.unchangedDays)
  const items = all.filter((i) => !i.unchangedDays)
  return [...runningOutMessages(items, siteUrl), ...(ask.length ? packMessages(['⏰ <b>Bảng giá cần xác nhận lại</b>', ...ask.map((i) => `• <b>${e(i.supplierName)}</b>: ${link(`${siteUrl}${i.href}`, i.name.slice(0, 200))} đã ${i.unchangedDays} ngày không đổi và không ghi ngày hết hạn. Hỏi lại giá còn đúng không.`)]) : [])]
}

function runningOutMessages(items: RunningOut[], siteUrl: string): string[] {
  if (!items.length) return []
  const shown = items.slice(0, REMINDERS_MAX)
  const suppliers = [...new Set(shown.map((i) => i.supplierName))]
  const line = (i: RunningOut) => `${i.daysLeft <= 15 ? '🔴' : '🟡'} ${link(`${siteUrl}${i.href}`, i.name.slice(0, 140))}: ngày cuối ${vnDate(i.lastDate)}, ${left(i)}`
  return packMessages([
    `⏰ <b>Sắp hết lịch chạy tour</b>: ${items.length} chương trình cần xin lịch mới.`,
    ...suppliers.map((s) => {
      const mine = shown.filter((i) => i.supplierName === s)
      const web = mine.filter((i) => i.source === 'WEB')
      const sheet = mine.filter((i) => i.source === 'SHEET')
      return [`<b>${e(s)}</b>`, ...(web.length ? ['Đang bán trên web:', ...web.map(line)] : []), ...(sheet.length ? ['Trong bảng của họ:', ...sheet.map(line)] : [])].join('\n')
    }),
    ...(items.length > REMINDERS_MAX ? [`Còn ${items.length - REMINDERS_MAX} chương trình nữa.`] : []),
    `Xem đủ: ${siteUrl}/admin/nha-cung-cap/nhac-lich`,
  ])
}

export const readErrorMessage = (supplierName: string, error: string, adminUrl: string) =>
  `⚠️ <b>${e(supplierName)}</b>: chưa đọc được bảng tổng hợp\n${e(error)}\nHệ thống vẫn thử lại mỗi ngày. Kiểm tra link: ${adminUrl}`

export type WaitingTour = { name: string; doubt?: string; rows: { kind: 'NEW' | 'PRICE' | 'GONE' }[]; costs: { byHand: boolean }[] }

/** Morning reminder of what still waits for a person: approve it, or "Giữ như web", and it is gone from here. */
export function waitingMessages(tours: WaitingTour[], siteUrl: string): string[] {
  const count = (t: WaitingTour, kind: WaitingTour['rows'][number]['kind']) => t.rows.filter((r) => r.kind === kind).length
  const lines = tours.flatMap((t) => {
    const parts = [
      [count(t, 'NEW'), 'ngày mới'],
      [count(t, 'PRICE'), 'ngày lệch giá'],
      [count(t, 'GONE'), 'ngày họ đã bỏ'],
      [t.costs.filter((c) => !c.byHand).length, 'ngày chờ ghi giá vốn'],
    ].flatMap(([n, label]) => (n ? [`${n} ${label}`] : []))
    if (!parts.length && !t.doubt) return []
    return [`• <b>${e(t.name.slice(0, 140))}</b>: ${parts.join(', ') || e(t.doubt!)}`]
  })
  if (!lines.length) return []
  return packMessages([`🖊 <b>Chờ duyệt lên web</b>: ${lines.length} tour khác với bảng nhà cung cấp.`, ...lines, `Duyệt hoặc giữ nguyên: ${siteUrl}/admin/nha-cung-cap/nhac-lich`])
}
