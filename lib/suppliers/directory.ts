import { fold } from '@/lib/leads/admin-leads'
import { SUPPLIER_SERVICE_LABELS, SUPPLIER_SERVICE_TYPES, type Supplier, type SupplierServiceType } from '@/lib/suppliers/schema'

/**
 * Admin → Nhà cung cấp: search, filters and the stat cards (design
 * 27/12/2026, step 1). Pure functions: the page loads the whole list (tens
 * of rows, a few hundred at most) and the browser narrows it, so typing
 * answers at once. The filters live in the URL so a filtered list can be
 * shared.
 *
 * URL: /admin/nha-cung-cap?q=bamboo&nhom=hotel&quan-he=direct&tt=ngung&thieu=sdt
 */

export type SupplierStatusFilter = 'dung' | 'ngung' | 'tat-ca'
/** "Thiếu gì": no phone number at all, or no product uses this supplier yet. */
export type SupplierGapFilter = 'sdt' | 'san-pham'
/** `NONE` = not in any group yet. */
export type SupplierGroupFilter = SupplierServiceType | 'NONE'

export interface SupplierFilters {
  q: string
  group?: SupplierGroupFilter
  relation?: 'DIRECT' | 'AGENT'
  status: SupplierStatusFilter
  gap?: SupplierGapFilter
}

export const EMPTY_SUPPLIER_FILTERS: SupplierFilters = { q: '', status: 'dung' }

export const SUPPLIER_STATUS_FILTERS: { value: SupplierStatusFilter; label: string }[] = [
  { value: 'dung', label: 'Đang dùng' },
  { value: 'ngung', label: 'Ngừng dùng' },
  { value: 'tat-ca', label: 'Mọi trạng thái' },
]

type Raw = Record<string, string | string[] | undefined>
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? ''

function pick<T extends string>(value: string, allowed: readonly T[]): T | undefined {
  return (allowed as readonly string[]).includes(value) ? (value as T) : undefined
}

/** Unknown values are dropped. */
export function parseSupplierFilters(params: Raw): SupplierFilters {
  return {
    q: first(params.q).slice(0, 80),
    group: pick(first(params.nhom).toUpperCase(), [...SUPPLIER_SERVICE_TYPES, 'NONE'] as const),
    relation: pick(first(params['quan-he']).toUpperCase(), ['DIRECT', 'AGENT'] as const),
    status: pick(first(params.tt), ['dung', 'ngung', 'tat-ca'] as const) ?? 'dung',
    gap: pick(first(params.thieu), ['sdt', 'san-pham'] as const),
  }
}

/** Defaults are left out so the URL stays short. */
export function supplierFiltersHref(filters: SupplierFilters): string {
  const params = new URLSearchParams()
  if (filters.q.trim()) params.set('q', filters.q.trim())
  if (filters.group) params.set('nhom', filters.group.toLowerCase())
  if (filters.relation) params.set('quan-he', filters.relation.toLowerCase())
  if (filters.status !== 'dung') params.set('tt', filters.status)
  if (filters.gap) params.set('thieu', filters.gap)
  const query = params.toString()
  return query ? `/admin/nha-cung-cap?${query}` : '/admin/nha-cung-cap'
}

export const hasSupplierFilters = (f: SupplierFilters) => Boolean(f.q.trim() || f.group || f.relation || f.gap || f.status !== 'dung')

export const supplierPhone = (s: Supplier) => s.contactPhone || s.phone

/** "0912 345 678 / 0987..." → "0912345678": the first number, for a tel: link. */
export function telHref(phone: string): string | null {
  const match = phone.match(/\+?\d[\d\s.()-]{6,}\d/)
  if (!match) return null
  const digits = match[0].replace(/[^\d+]/g, '')
  return `tel:${digits.startsWith('0') ? digits.slice(0, 11) : digits}`
}

/** Tours + hotels + cruises + combos using this supplier. */
export const productCount = (s: Supplier) => (s.tourCount ?? 0) + (s.hotelCount ?? 0) + (s.cruiseCount ?? 0) + (s.comboCount ?? 0)

export function productSummary(s: Supplier): string {
  return [
    s.tourCount ? `${s.tourCount} tour` : '',
    s.hotelCount ? `${s.hotelCount} khách sạn` : '',
    s.cruiseCount ? `${s.cruiseCount} du thuyền` : '',
    s.comboCount ? `${s.comboCount} combo` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

/**
 * Every word must be found somewhere, accents ignored: code, names, tax
 * code, people, contacts, notes, service groups and the names of the
 * products that use this supplier ("bamboo" finds the company behind
 * Khách sạn Bamboo Sapa). Phone and tax numbers match without spaces.
 */
export function supplierMatches(s: Supplier, query: string): boolean {
  const q = fold(query).trim()
  if (!q) return true
  const compactQuery = q.replace(/[\s.()-]/g, '')
  if (/^\+?\d{4,}$/.test(compactQuery)) {
    const numbers = [s.phone, s.contactPhone, s.taxCode].map((v) => (v ?? '').replace(/\D/g, ''))
    if (numbers.some((n) => n.includes(compactQuery.replace(/\D/g, '')))) return true
  }
  const hay = fold(
    [
      s.code, s.shortName, s.fullName, s.brandGroup, s.taxCode, s.directorName, s.contactName, s.phone, s.contactPhone, s.email,
      s.contactEmail, s.website, s.note, ...s.serviceTypes.map((t) => SUPPLIER_SERVICE_LABELS[t]), ...(s.productNames ?? []),
    ]
      .filter(Boolean)
      .join(' \n '),
  )
  return q.split(/\s+/).every((word) => hay.includes(word))
}

const inStatus = (s: Supplier, status: SupplierStatusFilter) => status === 'tat-ca' || (status === 'dung') === (s.status === 'ACTIVE')
const inGroup = (s: Supplier, group?: SupplierGroupFilter) => !group || (group === 'NONE' ? s.serviceTypes.length === 0 : s.serviceTypes.includes(group))
const inGap = (s: Supplier, gap?: SupplierGapFilter) => !gap || (gap === 'sdt' ? !supplierPhone(s) : productCount(s) === 0)

export function filterSuppliers(suppliers: Supplier[], f: SupplierFilters): Supplier[] {
  return suppliers.filter(
    (s) => inStatus(s, f.status) && inGroup(s, f.group) && (!f.relation || s.relation === f.relation) && inGap(s, f.gap) && supplierMatches(s, f.q),
  )
}

/** Stat cards: suppliers in use only, whatever is filtered below. */
export function supplierStats(suppliers: Supplier[]) {
  const active = suppliers.filter((s) => s.status === 'ACTIVE')
  return {
    active: active.length,
    noPhone: active.filter((s) => !supplierPhone(s)).length,
    noProduct: active.filter((s) => productCount(s) === 0).length,
  }
}

/** Chip numbers: how many suppliers of the chosen status are in each group (one supplier may count in several). */
export function groupCounts(suppliers: Supplier[], status: SupplierStatusFilter) {
  const shown = suppliers.filter((s) => inStatus(s, status))
  const counts = Object.fromEntries(SUPPLIER_SERVICE_TYPES.map((t) => [t, shown.filter((s) => inGroup(s, t)).length])) as Record<SupplierServiceType, number>
  return { ...counts, NONE: shown.filter((s) => inGroup(s, 'NONE')).length, ALL: shown.length }
}
