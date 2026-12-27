import { firstParam, foldText, listHref, matchesWords, pageParam, pickParam, type ListQuery, type RawParams } from '@/lib/admin-list/core'
import type { Supplier } from '@/lib/suppliers/schema'
import { provinceAreaCode, toAreaCodes } from '@/lib/suppliers/areas'

/**
 * Admin → Nhà cung cấp: search, filters and the stat cards (design
 * 27/12/2026, step 1). Pure functions: the page loads the whole list (tens
 * of rows, a few hundred at most) and the browser narrows it, so typing
 * answers at once. The filters live in the URL so a filtered list can be
 * shared.
 *
 * It uses the shared Admin list kit (components/admin/list).
 *
 * URL: /admin/nha-cung-cap?q=bamboo&nhom=hotel&quan-he=direct&tt=ngung&thieu=sdt&khu-vuc=vn-hp&trang=2
 */
export const SUPPLIER_LIST_PATH = '/admin/nha-cung-cap'

export type SupplierStatusFilter = 'dung' | 'ngung' | 'tat-ca'
/** "Thiếu gì": no phone number at all, no address, or no product uses this supplier yet. */
export type SupplierGapFilter = 'sdt' | 'dia-chi' | 'san-pham'

export interface SupplierFilters {
  q: string
  /** Key of a group, `NONE` = not in any group yet. */
  group?: string
  /** Country code (KR) or province (VN-HP): the supplier is there or serves it. */
  area?: string
  relation?: 'DIRECT' | 'AGENT'
  status: SupplierStatusFilter
  gap?: SupplierGapFilter
  page: number
}

export const EMPTY_SUPPLIER_FILTERS: SupplierFilters = { q: '', status: 'dung', page: 1 }

/** Unknown values are dropped; `groups` = keys of the groups that exist. */
export function parseSupplierFilters(params: RawParams, groups: string[]): SupplierFilters {
  return {
    q: firstParam(params.q).slice(0, 80),
    group: pickParam(firstParam(params.nhom).toUpperCase(), [...groups, 'NONE']),
    area: firstParam(params['khu-vuc']).toUpperCase().match(/^(VN-)?[A-Z]{2,5}$/)?.[0],
    relation: pickParam(firstParam(params['quan-he']).toUpperCase(), ['DIRECT', 'AGENT'] as const),
    status: pickParam(firstParam(params.tt), ['dung', 'ngung', 'tat-ca'] as const) ?? 'dung',
    gap: pickParam(firstParam(params.thieu), ['sdt', 'dia-chi', 'san-pham'] as const),
    page: pageParam(params.trang),
  }
}

/** Back to the address. Defaults are left out so it stays short. */
export const supplierQuery = (f: SupplierFilters): ListQuery => ({
  q: f.q || undefined,
  nhom: f.group?.toLowerCase(),
  'khu-vuc': f.area?.toLowerCase(),
  'quan-he': f.relation?.toLowerCase(),
  tt: f.status === 'dung' ? undefined : f.status,
  thieu: f.gap,
  trang: f.page > 1 ? String(f.page) : undefined,
})

export const supplierFiltersHref = (f: SupplierFilters) => listHref(SUPPLIER_LIST_PATH, supplierQuery(f), { trang: supplierQuery(f).trang })

export const hasSupplierFilters = (f: SupplierFilters) => Boolean(f.q.trim() || f.group || f.area || f.relation || f.gap || f.status !== 'dung')

/** Main contact, then the company line, then any other contact. */
export const supplierPhone = (s: Supplier) => s.contactPhone || s.phone || s.contacts?.find((c) => c.phone)?.phone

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
 * code, people, contacts, address, places served, notes, service groups and the names of the
 * products that use this supplier ("bamboo" finds the company behind
 * Khách sạn Bamboo Sapa). Phone and tax numbers match without spaces.
 */
export function supplierMatches(s: Supplier, query: string): boolean {
  const q = foldText(query)
  if (!q) return true
  const compactQuery = q.replace(/[\s.()-]/g, '')
  if (/^\+?\d{4,}$/.test(compactQuery)) {
    const numbers = [s.phone, s.contactPhone, s.taxCode, ...(s.contacts ?? []).flatMap((c) => [c.phone, c.zalo])].map((v) => (v ?? '').replace(/\D/g, ''))
    if (numbers.some((n) => n.includes(compactQuery.replace(/\D/g, '')))) return true
  }
  return matchesWords(
    [
      s.code, s.shortName, s.fullName, s.brandGroup, s.taxCode, s.directorName, s.contactName, s.phone, s.contactPhone, s.email,
      s.contactEmail, s.website, s.note, ...(s.groupNames ?? []), ...(s.productNames ?? []),
      s.address, s.provinceName, ...(s.areaNames ?? []), ...(s.areaAliases ?? []), ...(s.contacts ?? []).flatMap((c) => [c.name, c.roleTitle, c.email]),
    ],
    q,
  )
}

const inStatus = (s: Supplier, status: SupplierStatusFilter) => status === 'tat-ca' || (status === 'dung') === (s.status === 'ACTIVE')
const inGroup = (s: Supplier, group?: string) => !group || (group === 'NONE' ? s.serviceTypes.length === 0 : s.serviceTypes.includes(group))
const areasOf = (s: Supplier) => [...toAreaCodes(s), ...(s.provinceCode ? [provinceAreaCode(s.provinceCode)] : [])]
/** "Cả nước" (VN) serves every province. */
const inArea = (s: Supplier, area?: string) => !area || areasOf(s).some((code) => code === area || (code === 'VN' && area.startsWith('VN-')))
const inGap = (s: Supplier, gap?: SupplierGapFilter) => !gap || (gap === 'sdt' ? !supplierPhone(s) : gap === 'dia-chi' ? !s.address : productCount(s) === 0)

export function filterSuppliers(suppliers: Supplier[], f: SupplierFilters): Supplier[] {
  return suppliers.filter(
    (s) => inStatus(s, f.status) && inGroup(s, f.group) && inArea(s, f.area) && (!f.relation || s.relation === f.relation) && inGap(s, f.gap) && supplierMatches(s, f.q),
  )
}

/** Stat cards: suppliers in use only, whatever is filtered below. */
export function supplierStats(suppliers: Supplier[]) {
  const active = suppliers.filter((s) => s.status === 'ACTIVE')
  return {
    active: active.length,
    noPhone: active.filter((s) => !supplierPhone(s)).length,
    noAddress: active.filter((s) => !s.address).length,
    noProduct: active.filter((s) => productCount(s) === 0).length,
  }
}

/** Chip numbers: how many suppliers of the chosen status are in each group (one supplier may count in several). */
export function groupCounts(suppliers: Supplier[], status: SupplierStatusFilter, groups: string[]): Record<string, number> {
  const shown = suppliers.filter((s) => inStatus(s, status))
  return { ...Object.fromEntries([...groups, 'NONE'].map((g) => [g, shown.filter((s) => inGroup(s, g)).length])), ALL: shown.length }
}

/** Codes of every place some supplier is in or serves, for the "Khu vực" box. */
export const usedAreas = (suppliers: Supplier[]) => [...new Set(suppliers.flatMap(areasOf))]
