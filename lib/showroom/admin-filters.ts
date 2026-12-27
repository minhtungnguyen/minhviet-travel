import { firstParam, foldText, pageParam, pickParam, type ListQuery, type RawParams } from '@/lib/admin-list/core'
import { PROPERTY_TYPES, type PropertyType } from '@/lib/showroom/hotel-spec'
import { slugify } from '@/lib/showroom/showroom-form-codec'
import type { ShowroomKind, ShowroomStatus } from '@/modules/showroom/schemas/showroom.schema'

/**
 * Admin → Du thuyền & Khách sạn: search, filters, stats and paging
 * (work order mục F, phần 1). Everything lives in the URL so a filtered
 * list can be shared or bookmarked, and "Quay lại" from the edit page
 * lands on the same list. Pure functions only: the repository turns the
 * parsed filters into a Supabase query, the page renders them with the
 * shared Admin list kit (components/admin/list).
 *
 * URL: /admin/showroom?kind=HOTEL&q=sapa&khu-vuc=<area slug>&nhom=song
 *      &loai=resort&sao=5|4|3|1-2|chua&ncc=<supplier id>&tt=hien|nhap|an
 *      &anh=thieu&trang=2
 */

export const SHOWROOM_LIST_PATH = '/admin/showroom'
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

/** Unknown or malformed values are dropped, never passed to the database. */
export function parseShowroomAdminFilters(params: RawParams): ShowroomAdminFilters {
  const kind: ShowroomKind = firstParam(params.kind) === 'HOTEL' ? 'HOTEL' : 'CRUISE'
  const hotel = kind === 'HOTEL'
  const area = firstParam(params['khu-vuc'])
  const supplier = firstParam(params.ncc)
  return {
    kind,
    q: firstParam(params.q).slice(0, 80),
    area: AREA_SLUG.test(area) ? area : undefined,
    group: hotel ? undefined : pickParam(firstParam(params.nhom), ['bien', 'song'] as const),
    type: hotel ? pickParam(firstParam(params.loai).toUpperCase(), PROPERTY_TYPES) : undefined,
    stars: hotel ? pickParam(firstParam(params.sao), ['5', '4', '3', '1-2', 'chua'] as const) : undefined,
    supplier: hotel && UUID.test(supplier) ? supplier.toLowerCase() : undefined,
    status: pickParam(firstParam(params.tt), ['hien', 'nhap', 'an'] as const),
    missingPhotos: firstParam(params.anh) === 'thieu',
    page: pageParam(params.trang),
  }
}

/** Back to the address. Defaults are left out so it stays short; `kind` is always there. */
export const showroomAdminQuery = (f: ShowroomAdminFilters): ListQuery => ({
  kind: f.kind,
  q: f.q || undefined,
  'khu-vuc': f.area,
  nhom: f.group,
  loai: f.type?.toLowerCase(),
  sao: f.stars,
  ncc: f.supplier,
  tt: f.status,
  anh: f.missingPhotos ? 'thieu' : undefined,
  trang: f.page > 1 ? String(f.page) : undefined,
})

/** True when anything narrows the list (the "Xóa bộ lọc" link shows). */
export function hasActiveFilters(filters: ShowroomAdminFilters) {
  return Boolean(filters.q || filters.area || filters.group || filters.type || filters.stars || filters.supplier || filters.status || filters.missingPhotos)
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
