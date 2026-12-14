/**
 * Which product a page is about, from its URL. Same rules as the SQL
 * function product_ref_from_path() in database/migrations/0070 (keep both
 * in step): only product DETAIL pages count, never listings, /so-sanh,
 * news or the home page.
 */
export const PRODUCT_TYPES = ['group_tour_international', 'group_tour_domestic', 'hotel', 'cruise', 'park'] as const
export type ProductType = (typeof PRODUCT_TYPES)[number]
export type ProductRef = { type: ProductType; key: string }

export const PRODUCT_TYPE_LABEL: Record<ProductType, string> = {
  group_tour_international: 'Tour ghép quốc tế',
  group_tour_domestic: 'Tour ghép trong nước',
  hotel: 'Khách sạn',
  cruise: 'Du thuyền',
  park: 'Vé vui chơi',
}

export const isProductType = (v: unknown): v is ProductType => typeof v === 'string' && (PRODUCT_TYPES as readonly string[]).includes(v)

const SLUG = '([a-z0-9_-]{1,160})'
const RULES: { re: RegExp; type: ProductType; group: number; skip?: (m: RegExpExecArray) => boolean }[] = [
  { re: new RegExp(`^/tour-ghep-quoc-te/${SLUG}/?$`), type: 'group_tour_international', group: 1, skip: (m) => m[1] === 'so-sanh' },
  { re: new RegExp(`^/tour-ghep-trong-nuoc/${SLUG}/?$`), type: 'group_tour_domestic', group: 1, skip: (m) => m[1] === 'so-sanh' },
  { re: new RegExp(`^/hotels/${SLUG}/?$`), type: 'hotel', group: 1 },
  { re: new RegExp(`^/cruises/${SLUG}/?$`), type: 'cruise', group: 1 },
  { re: new RegExp(`^/ve-vui-choi/${SLUG}/${SLUG}/?$`), type: 'park', group: 2, skip: (m) => ['ket-qua', 'tat-ca', 'dat-doan'].includes(m[1]) },
]

export function productRefFromPath(input: string | null | undefined): ProductRef | null {
  if (!input) return null
  let path = input.replace(/^https?:\/\/[^/]+/i, '')
  path = path.split('#')[0].split('?')[0].toLowerCase()
  for (const rule of RULES) {
    const m = rule.re.exec(path)
    if (m && !rule.skip?.(m)) return { type: rule.type, key: m[rule.group] }
  }
  return null
}

/** Public URL of a product, for Admin links ('' when unknown, e.g. a park without its destination). */
export function productPath(ref: ProductRef, parkDestination?: string): string {
  switch (ref.type) {
    case 'group_tour_international':
      return `/tour-ghep-quoc-te/${ref.key}`
    case 'group_tour_domestic':
      return `/tour-ghep-trong-nuoc/${ref.key}`
    case 'hotel':
      return `/hotels/${ref.key}`
    case 'cruise':
      return `/cruises/${ref.key}`
    case 'park':
      return parkDestination ? `/ve-vui-choi/${parkDestination}/${ref.key}` : ''
  }
}

export const productTagKey = (type: string, key: string) => `${type}:${key}`

/** What a product card / detail page shows: the tag and the label staff chose in Admin. Never the numbers. */
export type PublicProductTag = { tag: 'most_booked' | 'most_interest' | 'most_viewed'; label: string }
export type PublicProductTags = Record<string, PublicProductTag>

export const groupTourProductType = (market: 'INTERNATIONAL' | 'DOMESTIC'): ProductType =>
  market === 'INTERNATIONAL' ? 'group_tour_international' : 'group_tour_domestic'

export const showroomProductType = (kind: 'HOTEL' | 'CRUISE'): ProductType => (kind === 'HOTEL' ? 'hotel' : 'cruise')

/** One product staff can pick for a lead / see in the report. */
export type ProductOption = { type: ProductType; key: string; name: string; path: string }
