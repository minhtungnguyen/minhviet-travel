import { foldAccents } from '@/lib/ai-import/text'
import type { PickupAdjustType } from '@/lib/group-tour-pickups/schema'

/**
 * Does the surcharge / discount of each pickup point fit the tour price?
 *
 * 27/12/2026: Bái Đính was sold at 2.510.000đ from Hà Nội instead of
 * 2.750.000đ. The stored tour price already was the Hà Nội price, and the
 * point took the 240.000đ off a second time, although the note of the date
 * said "Từ Hà Nội 2.750.000đ, từ Hải Phòng 2.990.000đ". This check reads such
 * notes and compares. Pure; used by AI Import and by the tour page in Admin.
 */

export type PricedPoint = {
  area: string
  adjustType: PickupAdjustType
  adjustUnit: 'PER_GUEST' | 'PER_GROUP'
  amountAdult?: number
}
/** A price the tour is sold at, with the staff / supplier text that goes with it. */
export type PriceSource = { label: string; adult?: number | null; text?: string | null }
export type PickupPriceWarning = { kind: 'mismatch' | 'check'; message: string }

type TourPrices = {
  departures: { departureDate: string; priceAdult?: number | null; note?: string | null }[]
  recurrence?: { priceAdult?: number | null; note?: string | null } | null
  priceOptions?: { label: string; priceAdult?: number | null; note?: string | null }[]
}

const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`
const dmy = (iso: string) => iso.split('-').reverse().join('/')
const isPriced = (p: PricedPoint) => p.adjustType === 'SURCHARGE' || p.adjustType === 'DISCOUNT'

export function pickupPriceSources(tour: TourPrices): PriceSource[] {
  const out: PriceSource[] = tour.departures.map((d) => ({ label: `Ngày đi ${dmy(d.departureDate)}`, adult: d.priceAdult, text: d.note }))
  if (tour.recurrence) out.push({ label: 'Lịch lặp', adult: tour.recurrence.priceAdult, text: tour.recurrence.note })
  // Price lines only count when nothing else carries a price ("Khách sạn 4 sao" is not the standard price then).
  if (!out.some((s) => typeof s.adult === 'number')) {
    const first = tour.priceOptions?.find((o) => typeof o.priceAdult === 'number')
    if (first) out.push({ label: `Mức giá "${first.label}"`, adult: first.priceAdult, text: first.note })
  }
  return out
}

/** What a guest pays at this point; undefined when it is not known or counted per group. */
export function adultPriceAt(base: number, p: PricedPoint): number | undefined {
  if (p.adjustType === 'NONE') return base
  if (!isPriced(p) || p.adjustUnit === 'PER_GROUP' || p.amountAdult === undefined) return undefined
  return Math.max(0, base + (p.adjustType === 'SURCHARGE' ? p.amountAdult : -p.amountAdult))
}

const ALIASES: Record<string, string[]> = { 'ha noi': ['hn'], 'hai phong': ['hp'], 'ho chi minh': ['hcm', 'sai gon', 'sg'] }
const areaKey = (name: string) => foldAccents(name).replace(/^(tp|thanh pho|tinh)[\s.]+/, '').trim()
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function firstMoney(text: string): { amount: number; index: number } | null {
  const found: { amount: number; index: number }[] = []
  const plain = /(?<!\d)(\d{1,3}(?:[.,]\d{3})+|\d{6,9})(?!\d)/.exec(text)
  if (plain) found.push({ amount: Number(plain[1].replace(/\D/g, '')), index: plain.index })
  const million = /(?<![\d.,])(\d+(?:[.,]\d+)?)\s*(?:trieu|tr\b)/.exec(text)
  if (million) found.push({ amount: Math.round(Number(million[1].replace(',', '.')) * 1_000_000), index: million.index })
  return found.sort((a, b) => a.index - b.index)[0] ?? null
}

/** "Từ Hà Nội 2.750.000đ, từ Hải Phòng 2.990.000đ" → the full price written right after each area name. */
export function areaPricesInText(text: string, areas: string[]): { area: string; amount: number }[] {
  const folded = foldAccents(text)
  const hits = [...new Set(areas)].flatMap((area) => {
    const key = areaKey(area)
    if (!key) return []
    const names = [key, ...(ALIASES[key] ?? [])].map(escape).join('|')
    return [...folded.matchAll(new RegExp(`(?<![a-z0-9])(?:${names})(?![a-z0-9])`, 'g'))].map((m) => ({ area, start: m.index, end: m.index + m[0].length }))
  })
  hits.sort((a, b) => a.start - b.start)
  return hits.flatMap((hit, i) => {
    const after = folded.slice(hit.end, Math.min(hits[i + 1]?.start ?? folded.length, hit.end + 40))
    const money = firstMoney(after)
    // "Hà Nội phụ thu 200.000đ" is a difference, not a price.
    if (!money || /phu thu|phu phi|giam|cong them|bot|re hon|[+-]\s*$/.test(after.slice(0, money.index))) return []
    return [{ area: hit.area, amount: money.amount }]
  })
}

export function pickupPriceWarnings(points: PricedPoint[], sources: PriceSource[]): PickupPriceWarning[] {
  const out: PickupPriceWarning[] = []
  const prices = sources.filter((s): s is PriceSource & { adult: number } => typeof s.adult === 'number' && s.adult > 0)
  const areas = points.map((p) => p.area)
  // The same mistake on many dates (or in the note and the quote) is told once.
  const told = new Set<string>()

  for (const source of prices) {
    if (!source.text) continue
    for (const { area, amount } of areaPricesInText(source.text, areas)) {
      // Hotel, ticket and tip amounts are far below a tour price.
      if (amount < source.adult * 0.4) continue
      const got = points.filter((p) => p.area === area).map((p) => adultPriceAt(source.adult, p))
      const known = got.filter((n): n is number => n !== undefined)
      if (!known.length || known.includes(amount)) continue
      const key = [area, amount, known[0], source.adult].join('|')
      if (told.has(key)) continue
      told.add(key)
      out.push({
        kind: 'mismatch',
        message: `${source.label}: ghi chú viết đón ${area} giá ${vnd(amount)}, nhưng theo phụ thu hoặc giảm đang nhập thì khách trả ${vnd(known[0])} (giá tour ${vnd(source.adult)}). Kiểm tra giá tour đã là giá của điểm nào`,
      })
    }
  }

  if (points.some(isPriced) && points.every((p) => p.adjustType !== 'NONE' && p.adjustType !== 'CONTACT')) {
    out.push({ kind: 'check', message: 'Không điểm đón nào có giá bằng giá tour. Thường phải có một điểm là giá chuẩn: kiểm tra lại giá tour đang là giá đón ở đâu' })
  }

  const lowest = prices.length ? Math.min(...prices.map((s) => s.adult)) : 0
  for (const p of points) {
    if (!lowest || !isPriced(p) || p.adjustUnit === 'PER_GROUP' || (p.amountAdult ?? 0) < lowest * 0.5) continue
    out.push({ kind: 'check', message: `Đón ${p.area}: ${p.adjustType === 'DISCOUNT' ? 'giảm' : 'phụ thu'} ${vnd(p.amountAdult ?? 0)} bằng hơn nửa giá tour ${vnd(lowest)}, có thể đã nhập giá trọn gói vào ô chênh lệch` })
  }
  return out
}
