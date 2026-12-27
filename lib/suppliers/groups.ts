import { z } from 'zod'

/**
 * Nhóm nhà cung cấp, two tiers (migration 0065 `supplier_categories`, owner
 * 27/12/2026). Staff edit the list at Admin → Nhà cung cấp → Nhóm. The key is
 * stored in suppliers.service_types and never changes. Client-safe, no I/O.
 */
export type SupplierTier = 'TRAVEL' | 'COMPANY'
export const SUPPLIER_TIER_LABELS: Record<SupplierTier, string> = { TRAVEL: 'Dịch vụ du lịch', COMPANY: 'Vận hành công ty' }
export const SUPPLIER_TIERS = ['TRAVEL', 'COMPANY'] as const

export type SupplierCategory = { id: string; key: string; name: string; tier: SupplierTier; sortOrder: number; active: boolean }

export const CATEGORY_KEY_PATTERN = /^[A-Z][A-Z0-9_]{1,39}$/

const fixed = (key: string, name: string, tier: SupplierTier, sortOrder: number): SupplierCategory => ({ id: key, key, name, tier, sortOrder, active: true })
/** The 7 groups of before migration 0065, used until that SQL runs. */
export const FALLBACK_CATEGORIES: SupplierCategory[] = [
  fixed('GROUP_TOUR', 'Tour ghép', 'TRAVEL', 10),
  fixed('HOTEL', 'Khách sạn & Resort', 'TRAVEL', 30),
  fixed('CRUISE', 'Du thuyền', 'TRAVEL', 40),
  fixed('TRANSPORT', 'Vận chuyển', 'TRAVEL', 50),
  fixed('TICKET', 'Vé vui chơi', 'TRAVEL', 60),
  fixed('VISA', 'Visa', 'TRAVEL', 80),
  fixed('OTHER', 'Khác', 'COMPANY', 240),
]

const TONES: Record<string, string> = {
  GROUP_TOUR: 'bg-blue-100 text-blue-900',
  LANDTOUR: 'bg-purple-100 text-purple-900',
  HOTEL: 'bg-emerald-100 text-emerald-900',
  CRUISE: 'bg-cyan-100 text-cyan-900',
  TRANSPORT: 'bg-orange-100 text-orange-900',
  TICKET: 'bg-pink-100 text-pink-900',
  FLIGHT: 'bg-sky-100 text-sky-900',
  VISA: 'bg-violet-100 text-violet-900',
  INSURANCE: 'bg-teal-100 text-teal-900',
  ESIM: 'bg-indigo-100 text-indigo-900',
  RESTAURANT: 'bg-red-100 text-red-900',
  GUIDE: 'bg-lime-100 text-lime-900',
  EVENT: 'bg-fuchsia-100 text-fuchsia-900',
}
export const categoryTone = (key: string) => TONES[key] ?? 'bg-muted text-foreground'

export const categoryName = (categories: SupplierCategory[], key: string) => categories.find((c) => c.key === key)?.name ?? key

/** Groups of one supplier in list order. */
export const sortKeys = (categories: SupplierCategory[], keys: string[]) => {
  const order = new Map(categories.map((c, i) => [c.key, i]))
  return [...keys].sort((a, b) => (order.get(a) ?? 999) - (order.get(b) ?? 999))
}

/** Groups to offer in a form: those in use, plus hidden ones this supplier already has. */
export const pickableCategories = (categories: SupplierCategory[], chosen: string[]) => categories.filter((c) => c.active || chosen.includes(c.key))

/** "In ấn & quà tặng" → "IN_AN_QUA_TANG", made unique with a number. */
export function categoryKeyFromName(name: string, used: string[]): string {
  const base =
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^[_0-9]+|_+$/g, '')
      .slice(0, 34) || 'NHOM'
  const root = base.length < 2 ? `NHOM_${base}` : base
  let key = root
  for (let n = 2; used.includes(key); n++) key = `${root}_${n}`
  return key
}

export const supplierCategorySchema = z.object({
  name: z.string().trim().min(2, 'Nhập tên nhóm').max(60),
  tier: z.enum(SUPPLIER_TIERS),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(100),
  active: z.boolean().default(true),
})
