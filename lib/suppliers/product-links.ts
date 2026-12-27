import { firstParam, foldText, matchesWords, pageParam, pickParam, type ListQuery, type RawParams } from '@/lib/admin-list/core'
import { nextHotelCode } from '@/lib/showroom/hotel-code'

/**
 * Admin → Nhà cung cấp → Gắn sản phẩm (design 27/12/2026, step 3): pick many
 * tours, hotels, ships and combos, then one supplier for all of them. Pure,
 * client-safe; the rules are checked again in product-links-service.ts and by
 * the database guards.
 *
 * URL: /admin/nha-cung-cap/gan-san-pham?loai=khach-san&gan=goi-y&q=cat+ba&trang=2
 */
export const PRODUCT_LINK_PATH = '/admin/nha-cung-cap/gan-san-pham'

export const PRODUCT_KINDS = ['TOUR', 'HOTEL', 'CRUISE', 'COMBO'] as const
export type ProductKind = (typeof PRODUCT_KINDS)[number]

/** `groups`: suppliers of these groups are offered first. */
export const PRODUCT_KIND_INFO: Record<ProductKind, { slug: string; label: string; noun: string; groups: string[]; adminPath: string; permission: string }> = {
  TOUR: { slug: 'tour', label: 'Tour ghép', noun: 'tour', groups: ['GROUP_TOUR', 'LANDTOUR'], adminPath: '/admin/tour-ghep', permission: 'group_tour' },
  HOTEL: { slug: 'khach-san', label: 'Khách sạn', noun: 'khách sạn', groups: ['HOTEL'], adminPath: '/admin/showroom', permission: 'showroom' },
  CRUISE: { slug: 'du-thuyen', label: 'Du thuyền', noun: 'du thuyền', groups: ['CRUISE'], adminPath: '/admin/showroom', permission: 'showroom' },
  COMBO: { slug: 'combo', label: 'Combo', noun: 'combo', groups: ['GROUP_TOUR', 'LANDTOUR', 'HOTEL'], adminPath: '/admin/combo', permission: 'combo' },
}

export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'

export interface LinkableProduct {
  id: string
  kind: ProductKind
  name: string
  status: ProductStatus
  supplierId?: string
  /** MV_… or KS_…: carries the ký hiệu of the supplier and never changes. */
  internalCode?: string
}
/** With the file it was entered from (staff note), which never leaves the server. */
export type SourcedProduct = LinkableProduct & { sourceRef?: string }

/** One line of the screen. */
export interface ProductLinkRow extends LinkableProduct {
  /** Why it cannot be ticked. */
  locked?: string
  suggestedSupplierId?: string
}

export interface SupplierChoice {
  id: string
  code: string
  name: string
  active: boolean
  serviceTypes: string[]
}

export const productKey = (p: { kind: ProductKind; id: string }) => `${p.kind}:${p.id}`

/** Why this product's supplier cannot be changed here, or undefined when it can. */
export function lockReason(product: LinkableProduct, canPublish: boolean): string | undefined {
  if (product.internalCode && product.supplierId) return `Đã có mã ${product.internalCode}, không đổi nhà cung cấp được`
  if (product.status === 'PUBLISHED' && !canPublish) return 'Đang hiện trên web, cần người có quyền đăng'
  return undefined
}

/** "Bảng giá combo Đà Nẵng 2026, COMBO-05" → "bang gia combo da nang 2026". AI Import names one file per tour, so it says nothing. */
function sourceFamily(sourceRef?: string): string | undefined {
  const text = foldText(sourceRef?.split(',')[0] ?? '')
  return text.length < 8 || text.startsWith('ai import') ? undefined : text
}

/**
 * Unlinked products entered from the same price table as products that already
 * have a supplier, when all of those agree on one. Only a hint: a person
 * still picks and saves.
 */
export function suggestSuppliers(products: SourcedProduct[]): Map<string, string> {
  const families = new Map<string, Set<string>>()
  for (const p of products) {
    const family = sourceFamily(p.sourceRef)
    if (family && p.supplierId) families.set(family, (families.get(family) ?? new Set()).add(p.supplierId))
  }
  const found = new Map<string, string>()
  for (const p of products) {
    const known = p.supplierId ? undefined : families.get(sourceFamily(p.sourceRef) ?? '')
    if (known?.size === 1) found.set(productKey(p), [...known][0])
  }
  return found
}

// Filters ---------------------------------------------------------------------

export type LinkState = 'chua' | 'goi-y' | 'da' | 'tat-ca'
export interface ProductLinkFilters {
  q: string
  kind?: ProductKind
  state: LinkState
  page: number
}

export function parseProductLinkFilters(params: RawParams): ProductLinkFilters {
  const slug = firstParam(params.loai)
  return {
    q: firstParam(params.q).slice(0, 80),
    kind: PRODUCT_KINDS.find((k) => PRODUCT_KIND_INFO[k].slug === slug),
    state: pickParam(firstParam(params.gan), ['goi-y', 'da', 'tat-ca'] as const) ?? 'chua',
    page: pageParam(params.trang),
  }
}

export const productLinkQuery = (f: ProductLinkFilters): ListQuery => ({
  q: f.q || undefined,
  loai: f.kind && PRODUCT_KIND_INFO[f.kind].slug,
  gan: f.state === 'chua' ? undefined : f.state,
  trang: f.page > 1 ? String(f.page) : undefined,
})

export const inLinkState = (row: ProductLinkRow, state: LinkState) =>
  state === 'tat-ca' || (state === 'da' ? Boolean(row.supplierId) : state === 'goi-y' ? Boolean(row.suggestedSupplierId) : !row.supplierId)

export function filterProductLinks(rows: ProductLinkRow[], f: ProductLinkFilters, suppliers: Map<string, SupplierChoice>): ProductLinkRow[] {
  return rows.filter((row) => {
    const supplier = suppliers.get(row.supplierId ?? '')
    return inLinkState(row, f.state) && (!f.kind || row.kind === f.kind) && matchesWords([row.name, row.internalCode, supplier?.code, supplier?.name], f.q)
  })
}

// Choosing and saving ---------------------------------------------------------

/** Active suppliers matching the search; the ones in a fitting group first. */
export function supplierChoices(suppliers: SupplierChoice[], kinds: ProductKind[], search: string) {
  const wanted = new Set(kinds.flatMap((k) => PRODUCT_KIND_INFO[k].groups))
  return suppliers
    .filter((s) => s.active && matchesWords([s.code, s.name], search))
    .map((s) => ({ ...s, fits: s.serviceTypes.some((g) => wanted.has(g)) }))
    .sort((a, b) => Number(b.fits) - Number(a.fits) || a.name.localeCompare(b.name, 'vi'))
}

export interface LinkPlan<T extends LinkableProduct> {
  product: T
  /** Hotels only: the KS_ code saved together with the supplier. */
  newCode?: string
}

/** What saving will do. A hotel gets its KS_ code with its supplier, as in the hotel form; nothing else gets a code here. */
export function planLinks<T extends LinkableProduct>(products: T[], supplierCode: string | null, usedHotelCodes: string[]): LinkPlan<T>[] {
  const used = [...usedHotelCodes]
  return products.map((product) => {
    if (!supplierCode || product.kind !== 'HOTEL' || product.internalCode) return { product }
    const newCode = nextHotelCode(supplierCode, used)
    used.push(newCode)
    return { product, newCode }
  })
}
