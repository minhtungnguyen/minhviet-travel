import { SITE_URL } from '@/constants/seo'
import { formatDate, formatVnd } from '@/lib/group-tours/derive'
import { fold } from '@/lib/leads/admin-leads'
import { offerOf, SINGLE_ROOM, type Need, type Option } from '@/lib/sales-assistant/model'

/**
 * The message to the customer, and the check of its numbers. Names, dates,
 * prices and links are written by code from the product data; the AI writes
 * only the greeting, the reason for each choice and the closing. Client-safe:
 * the screen checks again after every keystroke.
 */

const PRICES_SHOWN = 4

export function assembleMessage(input: { opening: string; closing: string; options: Option[] }): string {
  const picked = input.options.filter((o) => o.selected)
  const blocks = picked.map((o, i) => {
    const offer = offerOf(o)
    const lines = [`${picked.length > 1 ? `${i + 1}. ` : ''}${o.name}${o.duration && o.kind === 'group_tour' && !o.name.includes(o.duration) ? ` (${o.duration})` : ''}`]
    if (offer?.date) {
      const d = formatDate(offer.date)
      lines.push(`- Khởi hành: ${d.weekday}, ${d.dmy}${offer.returnDate ? `, về ${formatDate(offer.returnDate).dmy}` : ''}${o.from ? `, từ ${o.from}` : ''}`)
    } else if (o.from) lines.push(`- Khởi hành từ: ${o.from}`)
    if (offer?.prices.length) {
      lines.push(...offer.prices.filter((p) => p.label !== SINGLE_ROOM).slice(0, PRICES_SHOWN).map((p) => `- Giá ${p.label}: ${formatVnd(p.amount)}`))
      if (offer.total && offer.total.label.includes(',')) lines.push(`- Tạm tính ${offer.total.label}: ${formatVnd(offer.total.amount)}`)
    } else lines.push('- Giá: em báo theo ngày anh/chị đi')
    if (offer?.ask) lines.push('- Chỗ: để em kiểm tra rồi báo lại anh/chị')
    if (o.pitch) lines.push(`- ${o.pitch}`)
    lines.push(`- Xem chi tiết: ${SITE_URL}${o.path}`)
    if (o.pdfPath) lines.push(`- Chương trình đầy đủ (PDF): ${SITE_URL}${o.pdfPath}`)
    return lines.join('\n')
  })
  return [input.opening.trim(), ...blocks, input.closing.trim()].filter(Boolean).join('\n\n')
}

// ---------------------------------------------------------------------------
// The check

export type MessageIssue = { level: 'error' | 'warn'; message: string }

type Money = { text: string; fits: (amount: number) => boolean }

/** Every amount written in the text, in the ways Vietnamese staff write them. */
export function findMoney(text: string): Money[] {
  const found: Money[] = []
  let rest = text
  const take = (re: RegExp, read: (m: RegExpExecArray) => ((amount: number) => boolean) | null) => {
    rest = rest.replace(re, (...args) => {
      const m = args.slice(0, -2) as unknown as RegExpExecArray
      const fits = read(m)
      if (!fits) return m[0]
      found.push({ text: m[0].trim(), fits })
      return ' '
    })
  }
  const exact = (n: number) => (amount: number) => amount === n
  // 13tr990, 13 triệu 990 → 13,990,000; 13tr9 → 13,900,000
  take(/(?<![\d.,])(\d{1,4})\s?(?:triệu|tr|củ)\s?(\d{1,3})(?![\d.,]|\s?(?:người|khách|ngày|đêm|bé))/giu, (m) => exact(Number(m[1]) * 1_000_000 + Number(m[2].padEnd(3, '0')) * 1000))
  // 13,99 triệu: right when it is the real price rounded to the same number of digits
  take(/(?<![\d.,])(\d{1,4})(?:[.,](\d{1,3}))?\s?(?:triệu|tr|củ)(?![\p{L}\d])/giu, (m) => {
    const digits = m[2]?.length ?? 0
    const value = Number(`${m[1]}.${m[2] ?? 0}`)
    return (amount) => Math.abs(amount / 1_000_000 - value) <= 0.5 * 10 ** -digits + 1e-9
  })
  // 500k, 500 nghìn, 13.990k
  take(/(?<![\d.,])(\d{1,3}(?:[.,]\d{3})*|\d+)\s?(?:k|nghìn|ngàn)(?![\p{L}\d])/giu, (m) => exact(Number(m[1].replace(/[.,]/g, '')) * 1000))
  // 13.990.000đ, 13990000 đồng
  take(/(?<![\d.,])\d{1,3}(?:[.,]\d{3})+(?![\d]|[.,]\d)|(?<![\d.,])\d+(?=\s?(?:đ|₫|vnđ|vnd|đồng)(?![\p{L}\d]))/giu, (m) => {
    const n = Number(m[0].replace(/[.,]/g, ''))
    return n >= 10_000 ? exact(n) : null
  })
  return found
}

/** "06/02", "6/2/2027", "ngày 6 tháng 2", "mùng"/"thứ" are left alone. */
export function findDates(text: string): { text: string; day: number; month: number; year: number | null }[] {
  const out: { text: string; day: number; month: number; year: number | null }[] = []
  const add = (m: RegExpMatchArray) => {
    const [day, month, year] = [Number(m[1]), Number(m[2]), m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : null]
    if (day < 1 || day > 31 || month < 1 || month > 12) return
    if (!year && m[0].replace(/\s/g, '') === '24/7') return
    out.push({ text: m[0].trim(), day, month, year })
  }
  for (const m of text.matchAll(/(?<![\d/])(\d{1,2})\s?\/\s?(\d{1,2})(?:\s?\/\s?(\d{4}|\d{2}))?(?![\d/])/g)) add(m)
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})\s+tháng\s+(\d{1,2})(?:\s+năm\s+(\d{4}))?(?!\d)/giu)) add(m)
  return out
}

const URLS = /https?:\/\/\S+/g
const SEATS = /\b(?:con (?:du |nhieu |\d+ )?(?:cho|slot|ghe|phong)|da giu cho|giu cho thanh cong)\b/g
/** "Kiểm tra còn chỗ không" and "chưa rõ còn chỗ" do not claim anything. */
const UNSURE = /\b(?:kiem tra|xem|xac nhan|hoi|chua ro|chua biet|neu|khong ro)\b[^.!?\n]{0,30}$/

function claimsSeats(text: string): boolean {
  const t = fold(text)
  return [...t.matchAll(SEATS)].some((m) => !UNSURE.test(t.slice(Math.max(0, m.index - 60), m.index)))
}

/**
 * Compares the text with the product data. An error locks the copy and send
 * buttons, like a cashier's scanner that refuses a price tag it cannot find.
 */
export function checkMessage(text: string, options: Option[], need: Pick<Need, 'budgetPerPerson' | 'dateFrom' | 'dateTo'>, bannedPhrases: string[] = []): MessageIssue[] {
  const issues: MessageIssue[] = []
  const body = text.replace(URLS, ' ')
  // Only what is in the message: the price of a tour that was left out would be the wrong price here.
  const selected = options.filter((o) => o.selected)
  const offers = selected.flatMap((o) => offerOf(o) ?? [])
  // No product in the message (a plane ticket, a quote of our own): there is no web price to compare
  // with, so what staff typed is only pointed out.
  const byHand = selected.length === 0
  const amounts = [...offers.flatMap((o) => [...o.prices.map((p) => p.amount), ...(o.total ? [o.total.amount] : [])]), ...(need.budgetPerPerson ? [need.budgetPerPerson] : [])]
  const seen = new Set<string>()
  const once = (key: string, issue: MessageIssue) => {
    if (!seen.has(key)) issues.push(issue)
    seen.add(key)
  }
  for (const m of findMoney(body)) if (!amounts.some(m.fits)) once(`m${m.text}`, byHand ? { level: 'warn', message: `Số tiền "${m.text}" do anh/chị tự điền, hãy kiểm lại trước khi gửi.` } : { level: 'error', message: `Số tiền "${m.text}" không khớp với giá trên web của lựa chọn đã chọn.` })

  const days = [...offers.flatMap((o) => [o.date, o.returnDate]), need.dateFrom, need.dateTo].filter((d): d is string => Boolean(d))
  for (const d of findDates(body)) {
    const known = days.some((iso) => Number(iso.slice(8, 10)) === d.day && Number(iso.slice(5, 7)) === d.month && (!d.year || Number(iso.slice(0, 4)) === d.year))
    if (!known) once(`d${d.text}`, byHand ? { level: 'warn', message: `Ngày "${d.text}" do anh/chị tự điền, hãy kiểm lại trước khi gửi.` } : { level: 'error', message: `Ngày "${d.text}" không có trong lựa chọn đã chọn.` })
  }

  if (claimsSeats(body)) once('seats', { level: 'error', message: 'Tin đang nói chắc là còn chỗ hoặc đã giữ chỗ. Hãy đổi thành "em kiểm tra lại số chỗ rồi báo ngay".' })
  const folded = fold(body)
  for (const p of bannedPhrases) if (p.trim() && folded.includes(fold(p.trim()))) once(`b${p}`, { level: 'warn', message: `Có cụm từ không nên dùng: "${p.trim()}".` })
  if (/\[(?:số điện thoại|email|tên khách|số giấy tờ)\]/.test(text)) once('mask', { level: 'error', message: 'Tin còn chỗ trống trong ngoặc vuông, hãy điền hoặc xóa.' })
  return issues
}

export const isBlocked = (issues: MessageIssue[]) => issues.some((i) => i.level === 'error')
