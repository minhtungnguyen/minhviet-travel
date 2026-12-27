import { formatVnd } from '@/lib/group-tours/derive'
import {
  DEFAULT_CHILD_AGE_UNDER,
  DEFAULT_INFANT_AGE_UNDER,
  type GroupDiscount,
} from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * Giá trẻ em / em bé theo %, ưu đãi nhóm, mã tour nội bộ (owner rules
 * 14/12/2026, migration 0052). Pure, unit-tested.
 */

/** adult × percent, rounded UP to 1.000đ (owner 14/12: làm tròn lên hàng nghìn). */
export function percentOf(adult: number, percent: number): number {
  return Math.ceil((adult * percent) / 100 / 1000) * 1000
}

type PercentTour = { childPercent?: number; infantPercent?: number; infantAgeUnder?: number; childAgeUnder?: number }
type PricedDate = { priceAdult?: number; priceChild?: number; priceInfant?: number }

/** A date's own child/infant price wins; otherwise adult × the tour's %. */
export function effectiveKidPrices(tour: PercentTour, date: PricedDate): { child?: number; infant?: number } {
  const adult = date.priceAdult
  return {
    child: date.priceChild ?? (adult !== undefined && tour.childPercent ? percentOf(adult, tour.childPercent) : undefined),
    infant: date.priceInfant ?? (adult !== undefined && tour.infantPercent !== undefined ? percentOf(adult, tour.infantPercent) : undefined),
  }
}

export function ageBands(tour: PercentTour) {
  const infantUnder = tour.infantAgeUnder ?? DEFAULT_INFANT_AGE_UNDER
  const childUnder = tour.childAgeUnder ?? DEFAULT_CHILD_AGE_UNDER
  return { infantUnder, childUnder }
}

/**
 * Câu tuổi trẻ em (owner 14/12/2026: lời dễ hiểu kèm ví dụ). AI Import adds it
 * to every tour's child policy; the web adds it once when only % are set.
 */
export const AGE_AT_DEPARTURE_RULE =
  'Tuổi của trẻ được tính theo ngày khởi hành của đoàn, không phải ngày đặt tour. Ví dụ: bé chưa đủ 2 tuổi khi đặt nhưng đã tròn 2 tuổi vào ngày đi thì áp giá trẻ em.'

const mentionsDepartureAge = (line: string) =>
  line
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .includes('ngay khoi hanh')

/**
 * Lines for the website: "Trẻ em từ 2 đến dưới 12 tuổi: 90% giá người lớn".
 * Empty when no % is set. The age sentence is added only when the tour's own
 * child policy does not explain it already (no double line).
 */
export function kidPolicyLines(tour: PercentTour & { childPolicy?: string[] }): string[] {
  const { infantUnder, childUnder } = ageBands(tour)
  const lines: string[] = []
  if (tour.childPercent) lines.push(`Trẻ em từ ${infantUnder} đến dưới ${childUnder} tuổi: ${tour.childPercent}% giá người lớn`)
  if (tour.infantPercent !== undefined) {
    lines.push(tour.infantPercent === 0 ? `Em bé dưới ${infantUnder} tuổi: miễn phí` : `Em bé dưới ${infantUnder} tuổi: ${tour.infantPercent}% giá người lớn`)
  }
  if (lines.length && !(tour.childPolicy ?? []).some(mentionsDepartureAge)) lines.push(AGE_AT_DEPARTURE_RULE)
  return lines
}

/** "Từ 2 khách: giảm 500.000đ mỗi khách" / "Đoàn từ 10 khách: giảm 2.000.000đ cho cả đoàn". */
export function describeGroupDiscount(d: GroupDiscount): string {
  const base =
    d.mode === 'PER_GUEST'
      ? `Từ ${d.minGuests} khách: giảm ${formatVnd(d.amount)} mỗi khách`
      : `Đoàn từ ${d.minGuests} khách: giảm ${formatVnd(d.amount)} cho cả đoàn`
  return d.note ? `${base} (${d.note})` : base
}

/**
 * Best discount for a booking of `guests` people: every rule that applies
 * is turned into a total, the largest wins (rules do not stack).
 */
export function groupDiscountFor(discounts: GroupDiscount[], guests: number): { total: number; rule: GroupDiscount | null } {
  let best: { total: number; rule: GroupDiscount | null } = { total: 0, rule: null }
  for (const d of discounts) {
    if (guests < d.minGuests) continue
    const total = d.mode === 'PER_GUEST' ? d.amount * guests : d.amount
    if (total > best.total) best = { total, rule: d }
  }
  return best
}

// ---------------------------------------------------------------------------
// Mã tour nội bộ: MV_<KÝ HIỆU NCC>_<MÃ NƯỚC>_<SỐ>, vd MV_DSV_TQ_001.

/** Owner 14/12: TQ/HK/DL/HQ/NB/TL/SG…; tour nhiều nước dùng nước chính. */
export const COUNTRY_CODES: { code: string; label: string }[] = [
  { code: 'TQ', label: 'Trung Quốc' },
  { code: 'HK', label: 'Hồng Kông' },
  { code: 'MC', label: 'Ma Cao' },
  { code: 'DL', label: 'Đài Loan' },
  { code: 'HQ', label: 'Hàn Quốc' },
  { code: 'NB', label: 'Nhật Bản' },
  { code: 'TL', label: 'Thái Lan' },
  { code: 'SG', label: 'Singapore' },
  { code: 'ML', label: 'Malaysia' },
  { code: 'ID', label: 'Indonesia (Bali)' },
  { code: 'LA', label: 'Lào' },
  { code: 'CP', label: 'Campuchia' },
  { code: 'PL', label: 'Philippines' },
  { code: 'AD', label: 'Ấn Độ' },
  { code: 'DB', label: 'Dubai, Trung Đông' },
  { code: 'UC', label: 'Úc, New Zealand' },
  { code: 'CA', label: 'Châu Âu' },
  { code: 'MY', label: 'Mỹ, Canada' },
  { code: 'VN', label: 'Việt Nam (tour trong nước)' },
]

export const SUPPLIER_CODE_PATTERN = /^[A-Z0-9]{2,10}$/

/** "dsv " → "DSV"; null when it cannot be a ký hiệu. */
export function normalizeSupplierCode(raw: string): string | null {
  const code = raw.trim().toUpperCase()
  return SUPPLIER_CODE_PATTERN.test(code) ? code : null
}

/** Every internal tour code starts with this; staff cannot change it (owner 23/12/2026). */
export const INTERNAL_CODE_PREFIX = 'MV_'

/** Codes issued before migration 0061. */
const UNPREFIXED_CODE_PATTERN = /^[A-Z0-9]{2,10}_[A-Z]{2,3}_[0-9]{3,4}$/

/** "THS_TQ_001" → "MV_THS_TQ_001"; a code that has the prefix is returned as is (a supplier may itself be called MV). */
export function withInternalCodePrefix(code: string): string {
  return UNPREFIXED_CODE_PATTERN.test(code) ? `${INTERNAL_CODE_PREFIX}${code}` : code
}

/** Next free number for MV_SUPPLIER_COUNTRY_, from the codes already used (any status, with or without MV_). */
export function nextInternalCode(supplierCode: string, countryCode: string, usedCodes: string[]): string {
  const prefix = `${INTERNAL_CODE_PREFIX}${supplierCode}_${countryCode}_`
  const max = usedCodes
    .map(withInternalCodePrefix)
    .filter((c) => c.startsWith(prefix))
    .map((c) => Number(c.slice(prefix.length)))
    .filter((n) => Number.isInteger(n))
    .reduce((a, b) => Math.max(a, b), 0)
  return `${prefix}${String(max + 1).padStart(3, '0')}`
}
