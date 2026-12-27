import type { AiPickup, AiTour } from '@/lib/ai-import/group-tours/ai-schema'
import type { PickupInput, PickupKind } from '@/lib/group-tour-pickups/schema'
import { pickupPriceSources } from '@/lib/group-tour-pickups/price-check'
import { percentOf } from '@/lib/group-tours/pricing'
import { slugify } from '@/lib/group-tours/slugify'

/**
 * Điểm đón in an AI draft (owner 27/12/2026, bước 3). The model copies what the
 * file says; code works out the difference. When the file gives a full price per
 * point ("từ Hà Nội 2.750.000đ, từ Hải Phòng 2.990.000đ") the model never
 * subtracts: it copies both prices and this file compares them with the tour
 * price, so a discount can not be taken twice. Pure, no server imports.
 */

/** Points as they will be saved, except that area and place are still names. */
export type ResolvedPickup = Omit<PickupInput, 'id' | 'areaId' | 'placeId'> & {
  /** Position in the AI draft (the review form and the flags count from it). */
  source: number
  area: string
  place?: string
  /** Full adult price copied from the file, when the difference was worked out by code. */
  fullPrice?: number
  basePrice?: number
  /** Problems code found while reading this point. */
  problems: { kind: 'wrong' | 'check'; message: string }[]
}

export type PickupCatalogueRef = {
  areas: { id: string; name: string }[]
  places: { id: string; areaId: string; name: string }[]
}

const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`
const clean = (text: string | null | undefined, max: number) => text?.trim().slice(0, max).trim() || undefined
const money = (n: number | null | undefined, min = 0) => (typeof n === 'number' && Number.isInteger(n) && n >= min && n <= 100_000_000 ? n : undefined)

/** "4h30", "04:30" → "04:30"; anything else is not a time. */
export function normalizeClock(value: string | null | undefined): string | undefined {
  const m = /^\s*(\d{1,2})\s*(?:[h:.]|giờ)\s*(\d{2})?\s*$/iu.exec(value ?? '')
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return undefined
  return `${m[1].padStart(2, '0')}:${m[2] ?? '00'}`
}

type BaseRow = { adult: number; child?: number; infant?: number }

function baseRows(tour: AiTour): BaseRow[] {
  const rows = [...tour.departures, ...(tour.recurrence ? [tour.recurrence] : [])].flatMap((d) =>
    typeof d.priceAdult === 'number' ? [{ adult: d.priceAdult, child: d.priceChild ?? undefined, infant: d.priceInfant ?? undefined }] : [],
  )
  if (rows.length) return rows
  const first = pickupPriceSources(tour)[0]?.adult
  return typeof first === 'number' ? [{ adult: first }] : []
}

/** The tour price that the full prices per point must be compared with. */
function findBase(tour: AiTour): { base?: BaseRow; many: boolean } {
  const rows = baseRows(tour)
  const levels = [...new Set(rows.map((r) => r.adult))]
  if (levels.length <= 1) return { base: rows[0], many: false }
  const full = (tour.pickups ?? []).map((p) => p.priceAdult)
  return { base: rows.find((r) => full.includes(r.adult)), many: true }
}

/** Difference for children: full price in the file, else the tour's percentage, else "same as adult" (undefined). */
function partDelta(full: number | null | undefined, base: number | undefined, percent: number | null | undefined, adultFull: number, adultBase: number): number | undefined {
  if (typeof full === 'number' && base !== undefined) return full - base
  if (percent) return percentOf(adultFull, percent) - percentOf(adultBase, percent)
  return undefined
}

export function resolvePickups(tour: AiTour): ResolvedPickup[] {
  const { base, many } = findBase(tour)
  return (tour.pickups ?? []).slice(0, 30).map((p, source) => {
    const problems: ResolvedPickup['problems'] = []
    const time = normalizeClock(p.time)
    const wantsTime = p.timeMode === 'EXACT' || p.timeMode === 'APPROX'
    if (wantsTime && !time) problems.push({ kind: 'check', message: p.time ? `Giờ "${p.time}" không đọc được: nhập lại dạng 05:30` : 'Chưa có giờ đón nên web ghi "Liên hệ Minh Việt Travel"' })

    const out: ResolvedPickup = {
      source,
      area: clean(p.area, 80) ?? '',
      place: clean(p.place, 160),
      routeLabel: clean(p.routeLabel, 80),
      kind: p.kind,
      timeMode: wantsTime && !time ? 'CONTACT' : p.timeMode,
      time: wantsTime ? time : undefined,
      timeTo: wantsTime && time ? normalizeClock(p.timeTo) : undefined,
      dayOffset: p.nightBefore ? -1 : 0,
      adjustType: p.adjustType,
      adjustUnit: 'PER_GUEST',
      amountAdult: undefined,
      amountChild: undefined,
      amountInfant: undefined,
      dropoffNote: clean(p.dropoffNote, 300),
      note: clean(p.note, 300),
      problems,
    }

    if (typeof p.priceAdult === 'number') {
      out.fullPrice = p.priceAdult
      if (!base) {
        out.adjustType = 'CONTACT'
        problems.push({
          kind: 'wrong',
          message: many
            ? `File ghi giá trọn gói ${vnd(p.priceAdult)} ở điểm này nhưng tour có nhiều mức giá theo ngày và không mức nào trùng: điền tay phụ thu hoặc giảm`
            : `File ghi giá trọn gói ${vnd(p.priceAdult)} ở điểm này nhưng tour chưa có giá để so`,
        })
        return out
      }
      const delta = p.priceAdult - base.adult
      out.basePrice = base.adult
      out.adjustType = delta === 0 ? 'NONE' : delta > 0 ? 'SURCHARGE' : 'DISCOUNT'
      if (delta !== 0) {
        out.amountAdult = Math.abs(delta)
        const part = (value: number | undefined, who: string) => {
          if (value === undefined) return undefined
          if (value !== 0 && value > 0 !== delta > 0) {
            problems.push({ kind: 'check', message: `Chênh lệch ${who} ngược chiều với người lớn: điền tay sau khi nhập` })
            return undefined
          }
          return Math.abs(value)
        }
        out.amountChild = part(partDelta(p.priceChild, base.child, tour.childPercent, p.priceAdult, base.adult), 'trẻ em')
        out.amountInfant = part(partDelta(null, undefined, tour.infantPercent, p.priceAdult, base.adult), 'em bé')
        if (many) problems.push({ kind: 'check', message: `Tour có nhiều mức giá theo ngày; chênh lệch tính từ mức ${vnd(base.adult)}: kiểm tra có đúng cho các ngày khác` })
      }
      return out
    }

    if (p.adjustType === 'SURCHARGE' || p.adjustType === 'DISCOUNT') {
      const adult = money(p.amountAdult, 1)
      if (adult === undefined) {
        out.adjustType = 'CONTACT'
        problems.push({ kind: 'check', message: 'File nói có phụ thu hoặc giảm nhưng không đọc được số tiền' })
        return out
      }
      out.adjustUnit = p.adjustUnit
      out.amountAdult = adult
      if (p.adjustUnit === 'PER_GUEST') {
        out.amountChild = money(p.amountChild)
        out.amountInfant = money(p.amountInfant)
      }
    }
    return out
  })
}

// Catalogue --------------------------------------------------------------------

const AREA_ALIASES: Record<string, string> = { hn: 'ha-noi', hp: 'hai-phong', hcm: 'ho-chi-minh', 'sai-gon': 'ho-chi-minh', 'quang-ninh-ha-long': 'ha-long' }
const areaSlug = (name: string) => {
  const slug = slugify(name).replace(/^(tp|thanh-pho|tinh)-/, '')
  return AREA_ALIASES[slug] ?? slug
}

export function matchArea(name: string, catalogue: PickupCatalogueRef) {
  const slug = areaSlug(name)
  return slug ? catalogue.areas.find((a) => areaSlug(a.name) === slug) : undefined
}

/** Same name, or one name inside the other when that points at a single place ("Nhà hát lớn" → "Nhà hát lớn Hải Phòng"). */
export function matchPlace(name: string, areaId: string, catalogue: PickupCatalogueRef) {
  const slug = slugify(name)
  if (!slug) return undefined
  const inArea = catalogue.places.filter((p) => p.areaId === areaId).map((p) => ({ p, slug: slugify(p.name) }))
  const exact = inArea.find((x) => x.slug === slug)
  if (exact) return exact.p
  const long = (s: string) => s.split('-').length >= 3
  const near = inArea.filter((x) => long(x.slug) && long(slug) && (`-${x.slug}-`.includes(`-${slug}-`) || `-${slug}-`.includes(`-${x.slug}-`)))
  return near.length === 1 ? near[0].p : undefined
}

export const EMPTY_AI_PICKUP: AiPickup = {
  area: '',
  place: null,
  routeLabel: null,
  kind: 'FIXED' satisfies PickupKind,
  timeMode: 'CONTACT',
  time: null,
  timeTo: null,
  nightBefore: false,
  adjustType: 'CONTACT',
  adjustUnit: 'PER_GUEST',
  amountAdult: null,
  amountChild: null,
  amountInfant: null,
  priceAdult: null,
  priceChild: null,
  dropoffNote: null,
  note: null,
  quote: null,
  priceQuote: null,
}
