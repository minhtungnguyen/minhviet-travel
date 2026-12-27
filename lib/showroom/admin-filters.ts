import { PROPERTY_TYPES, type PropertyType } from '@/lib/showroom/hotel-spec'
import { slugify } from '@/lib/showroom/showroom-form-codec'
import type { ShowroomKind, ShowroomStatus } from '@/modules/showroom/schemas/showroom.schema'

/**
 * Admin → Du thuyền & Khách sạn: search, filters, stats and paging
 * (work order mục F, phần 1). Everything lives in the URL so a filtered
 * list can be shared or bookmarked, and "Quay lại" from the edit page
 * lands on the same list. Pure functions only: the repository turns the
 * parsed filters into a Supabase query, the page renders them.
 *
 * URL: /admin/showroom?kind=HOTEL&q=sapa&khu-vuc=<area slug>&nhom=song
 *      &loai=resort&sao=5|4|3|1-2|chua&ncc=<supplier id>&tt=hien|nhap|an
 *      &anh=thieu&trang=2
 */

export const ADMIN_PAGE_SIZE = 20
/** "Thiếu ảnh" = fewer than this many photos (owner 20/12/2026). The public page only shows the photo strip from 5. */
export const MIN_PHOTOS = 4

export type StatusFilter = 'hien' | 'nhap' | 'an'
export type StarFilter = '5' | '4' | '3' | '1-2' | 'chua'
export type CruiseGroupFilter = 'bien' | 'song'

export interface ShowroomAdminFilters {
  kind: ShowroomKind
  q: string
  area?: string
  group?: CruiseGroupFilter
  type?: PropertyType
  stars?: StarFilter
  supplier?: string
  status?: StatusFilter
  missingPhotos: boolean
  page: number
}

export const STATUS_FILTERS: { value: StatusFilter; label: string; status: ShowroomStatus }[] = [
  { value: 'hien', label: 'Đang hiển thị', status: 'PUBLISHED' },
  { value: 'nhap', label: 'Nháp', status: 'DRAFT' },
  { value: 'an', label: 'Đã ẩn', status: 'ARCHIVED' },
]

export const STAR_FILTERS: { value: StarFilter; label: string }[] = [
  { value: '5', label: '5 sao' },
  { value: '4', label: '4 sao' },
  { value: '3', label: '3 sao' },
  { value: '1-2', label: '1–2 sao' },
  { value: 'chua', label: 'Chưa xác minh sao' },
]

export const CRUISE_GROUP_FILTERS: { value: CruiseGroupFilter; label: string }[] = [
  { value: 'bien', label: 'Biển & vịnh' },
  { value: 'song', label: 'Sông' },
]

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const AREA_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

type Raw = Record<string, string | string[] | undefined>
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? ''

function pick<T extends string>(value: string, allowed: readonly T[]): T | undefined {
  return (allowed as readonly string[]).includes(value) ? (value as T) : undefined
}

/** Unknown or malformed values are dropped, never passed to the database. */
export function parseShowroomAdminFilters(params: Raw): ShowroomAdminFilters {
  const kind: ShowroomKind = first(params.kind) === 'HOTEL' ? 'HOTEL' : 'CRUISE'
  const hotel = kind === 'HOTEL'
  const area = first(params['khu-vuc'])
  const supplier = first(params.ncc)
  const page = Number.parseInt(first(params.trang), 10)
  return {
    kind,
    q: first(params.q).slice(0, 80),
    area: AREA_SLUG.test(area) ? area : undefined,
    group: hotel ? undefined : pick(first(params.nhom), ['bien', 'song'] as const),
    type: hotel ? pick(first(params.loai).toUpperCase(), PROPERTY_TYPES) : undefined,
    stars: hotel ? pick(first(params.sao), ['5', '4', '3', '1-2', 'chua'] as const) : undefined,
    supplier: hotel && UUID.test(supplier) ? supplier.toLowerCase() : undefined,
    status: pick(first(params.tt), ['hien', 'nhap', 'an'] as const),
    missingPhotos: first(params.anh) === 'thieu',
    page: Number.isFinite(page) && page > 1 ? Math.min(page, 1000) : 1,
  }
}

/** Back to the query string. Defaults are left out so the URL stays short. */
export function showroomAdminQuery(filters: ShowroomAdminFilters, change: Partial<ShowroomAdminFilters> = {}) {
  const next = { ...filters, ...change }
  // Any change other than the page itself starts again at page 1.
  if (!('page' in change)) next.page = 1
  const params = new URLSearchParams({ kind: next.kind })
  if (next.q) params.set('q', next.q)
  if (next.area) params.set('khu-vuc', next.area)
  if (next.group) params.set('nhom', next.group)
  if (next.type) params.set('loai', next.type.toLowerCase())
  if (next.stars) params.set('sao', next.stars)
  if (next.supplier) params.set('ncc', next.supplier)
  if (next.status) params.set('tt', next.status)
  if (next.missingPhotos) params.set('anh', 'thieu')
  if (next.page > 1) params.set('trang', String(next.page))
  return params.toString()
}

export function showroomAdminHref(filters: ShowroomAdminFilters, change: Partial<ShowroomAdminFilters> = {}) {
  return `/admin/showroom?${showroomAdminQuery(filters, change)}`
}

/** True when anything narrows the list (the "Xóa bộ lọc" link shows). */
export function hasActiveFilters(filters: ShowroomAdminFilters) {
  return Boolean(filters.q || filters.area || filters.group || filters.type || filters.stars || filters.supplier || filters.status || filters.missingPhotos)
}

/** Lower-case, no Vietnamese accents: "Bãi Cháy" → "bai chay". */
export function foldText(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * The search split into words (at most 5). Each word must match the name,
 * the slug or the area name; names keep their accents, so the accent-free
 * word is also tried on the slug ("ha long" finds "vinpearl-resort-spa-ha-long",
 * "bai chay" finds the area "Bãi Cháy - Quảng Ninh"). Characters that would
 * break PostgREST's `or=(...)` syntax are removed.
 */
export function searchWords(q: string) {
  return q
    .replace(/[,()"*\\%.:]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5)
    .map((word) => ({ name: word, slug: slugify(word) }))
}

/** Areas whose name contains the word, accents ignored. */
export function matchAreaIds(areas: { id: string; name: string }[], word: string) {
  const needle = foldText(word)
  if (!needle) return []
  return areas.filter((area) => foldText(area.name).includes(needle)).map((area) => area.id)
}

// ---------------------------------------------------------------------------
// Stats (the five cards at the top)

export interface StatRow {
  id: string
  status: ShowroomStatus
  starRating?: number | null
  starBasis?: string | null
  /** Photos counted up to MIN_PHOTOS (the query reads only the first few entries). */
  hasEnoughPhotos: boolean
}

export interface ShowroomAdminStats {
  total: number
  published: number
  draft: number
  archived: number
  unverifiedStars: number
  missingPhotos: number
  missingPhotoIds: string[]
}

/** Same rule as the web: no star, or a star marked "Chưa xác minh", shows no stars to customers. */
export function isUnverifiedStar(row: Pick<StatRow, 'starRating' | 'starBasis'>) {
  return row.starRating == null || row.starBasis === 'UNVERIFIED'
}

export function computeShowroomStats(rows: StatRow[]): ShowroomAdminStats {
  const missingPhotoIds = rows.filter((row) => !row.hasEnoughPhotos).map((row) => row.id)
  return {
    total: rows.length,
    published: rows.filter((row) => row.status === 'PUBLISHED').length,
    draft: rows.filter((row) => row.status === 'DRAFT').length,
    archived: rows.filter((row) => row.status === 'ARCHIVED').length,
    unverifiedStars: rows.filter(isUnverifiedStar).length,
    missingPhotos: missingPhotoIds.length,
    missingPhotoIds,
  }
}

export function pageCount(total: number, pageSize = ADMIN_PAGE_SIZE) {
  return Math.max(1, Math.ceil(total / pageSize))
}

/** "1–20 trên 23". */
export function rangeLabel(page: number, total: number, pageSize = ADMIN_PAGE_SIZE) {
  if (total === 0) return '0 kết quả'
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return `${from}–${to} trên ${total}`
}

/** Page numbers to show: first, last, current ±1, with gaps as null. */
export function pageWindow(page: number, pages: number): (number | null)[] {
  const wanted = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages))
  const sorted = [...wanted].sort((a, b) => a - b)
  const out: (number | null)[] = []
  sorted.forEach((n, index) => {
    if (index > 0 && n - sorted[index - 1] > 1) out.push(null)
    out.push(n)
  })
  return out
}
