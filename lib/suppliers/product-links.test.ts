import { describe, expect, it, vi } from 'vitest'
import type { ActorContext } from '@/shared/auth/guards'
import { AppError } from '@/shared/errors/app-error'
import { filterProductLinks, lockReason, parseProductLinkFilters, planLinks, productLinkQuery, suggestSuppliers, supplierChoices, type ProductLinkRow, type SourcedProduct, type SupplierChoice } from '@/lib/suppliers/product-links'
import type { ProductLinkRepository } from '@/lib/suppliers/product-links-repository'
import { ProductLinkService } from '@/lib/suppliers/product-links-service'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const [SITE, AAA, BBB, OLD] = [uuid(900), uuid(901), uuid(902), uuid(903)]
const product = (n: number, over: Partial<SourcedProduct> = {}): SourcedProduct => ({ id: uuid(n), kind: 'TOUR', name: `Sản phẩm ${n}`, status: 'DRAFT', ...over })

describe('suggestions', () => {
  const table = 'Bảng giá miền Trung 2026, COMBO-'
  it('follows products of the same price table when they agree', () => {
    const list = [product(1, { sourceRef: `${table}01`, supplierId: AAA }), product(2, { sourceRef: `${table}02` }), product(3, { sourceRef: 'poster' }), product(4)]
    expect([...suggestSuppliers(list)]).toEqual([[`TOUR:${uuid(2)}`, AAA]])
  })
  it('says nothing when they disagree or came from AI Import', () => {
    expect(suggestSuppliers([product(1, { sourceRef: `${table}01`, supplierId: AAA }), product(2, { sourceRef: `${table}02`, supplierId: BBB }), product(3, { sourceRef: `${table}03` })]).size).toBe(0)
    expect(suggestSuppliers([product(1, { sourceRef: 'AI Import · a.docx', supplierId: AAA }), product(2, { sourceRef: 'AI Import · a.docx' })]).size).toBe(0)
  })
})

describe('list', () => {
  const suppliers: SupplierChoice[] = [
    { id: AAA, code: 'AAA', name: 'An Bình', active: true, serviceTypes: ['GROUP_TOUR'] },
    { id: BBB, code: 'BBB', name: 'Biển Xanh', active: true, serviceTypes: ['CRUISE'] },
    { id: OLD, code: 'OLD', name: 'Cũ', active: false, serviceTypes: ['CRUISE'] },
  ]
  const byId = new Map(suppliers.map((s) => [s.id, s]))
  const rows: ProductLinkRow[] = [product(1), product(2, { kind: 'CRUISE', supplierId: BBB }), { ...product(3), suggestedSupplierId: AAA }]
  const found = (params: Record<string, string>) => filterProductLinks(rows, parseProductLinkFilters(params), byId).map((r) => r.name)

  it('starts with what is still missing, and searches the supplier too', () => {
    expect(found({})).toEqual(['Sản phẩm 1', 'Sản phẩm 3'])
    expect(found({ gan: 'goi-y' })).toEqual(['Sản phẩm 3'])
    expect(found({ gan: 'tat-ca', q: 'bien xanh' })).toEqual(['Sản phẩm 2'])
    expect(found({ gan: 'tat-ca', loai: 'du-thuyen' })).toEqual(['Sản phẩm 2'])
    expect(productLinkQuery(parseProductLinkFilters({ gan: 'la', loai: 'tour', trang: '2' }))).toEqual({ q: undefined, loai: 'tour', gan: undefined, trang: '2' })
  })
  it('offers suppliers in use, the fitting group first', () => {
    expect(supplierChoices(suppliers, ['CRUISE'], '').map((s) => s.code)).toEqual(['BBB', 'AAA'])
    expect(supplierChoices(suppliers, ['TOUR'], 'an binh').map((s) => s.code)).toEqual(['AAA'])
  })
  it('gives codes to hotels only, one after the other', () => {
    const plan = planLinks([product(1, { kind: 'HOTEL' }), product(2, { kind: 'HOTEL' }), product(3), product(4, { kind: 'CRUISE' })], 'AAA', ['KS_AAA_004', 'KS_BBB_009'])
    expect(plan.map((p) => p.newCode)).toEqual(['KS_AAA_005', 'KS_AAA_006', undefined, undefined])
    expect(planLinks([product(1, { kind: 'HOTEL' })], null, [])[0].newCode).toBeUndefined()
  })
  it('locks products with a code, and live ones without the right to publish', () => {
    expect(lockReason(product(1, { supplierId: AAA, internalCode: 'MV_AAA_VN_001' }), true)).toContain('MV_AAA_VN_001')
    expect(lockReason(product(1, { status: 'PUBLISHED' }), false)).toContain('quyền đăng')
    expect(lockReason(product(1, { status: 'PUBLISHED', supplierId: AAA }), true)).toBeUndefined()
  })
})

describe('ProductLinkService', () => {
  const ALL = ['supplier.read', ...['group_tour', 'showroom', 'combo'].flatMap((p) => ['read', 'manage', 'publish'].map((r) => `${p}.${r}`))]
  const actor = (permissions: string[]) => ({ userId: 'u', organizationId: 'org', websiteIds: [], roles: [], accountStatus: 'ACTIVE', permissions: new Set(permissions) }) as ActorContext
  function setup(products: SourcedProduct[], setSupplier = vi.fn(async () => true)) {
    const repository = {
      products: async (_site: string, kind: string) => products.filter((p) => p.kind === kind),
      usedHotelCodes: async () => ['KS_AAA_001'],
      setSupplier,
    } as unknown as ProductLinkRepository
    const suppliers = {
      findById: async (id: string) => (id === uuid(999) ? null : { id, websiteId: id === BBB ? uuid(555) : SITE, code: 'AAA', status: id === OLD ? 'INACTIVE' : 'ACTIVE' }) as never,
    }
    const audit = vi.fn(async () => undefined)
    return { service: new ProductLinkService(repository, suppliers, async () => 'org', audit), setSupplier, audit }
  }
  const item = (p: SourcedProduct, seenSupplierId: string | null = p.supplierId ?? null) => ({ kind: p.kind, id: p.id, seenSupplierId })

  it('shows only the kinds a person may edit', () => {
    expect(ProductLinkService.kinds(actor(ALL))).toEqual(['TOUR', 'HOTEL', 'CRUISE', 'COMBO'])
    expect(ProductLinkService.kinds(actor(['supplier.manage', 'combo.read', 'combo.manage', 'showroom.read']))).toEqual(['COMBO'])
    expect(ProductLinkService.kinds(actor(ALL.filter((p) => p !== 'supplier.read')))).toEqual([])
  })

  it('never sends the source file to the browser', async () => {
    const { service } = setup([product(1, { sourceRef: 'Bảng giá mật' })])
    expect(JSON.stringify(await service.list(actor(ALL), SITE))).not.toContain('Bảng giá')
  })

  it('saves each product with its own audit line; a hotel also gets its code', async () => {
    const [tour, hotel, ship] = [product(1), product(2, { kind: 'HOTEL' }), product(3, { kind: 'CRUISE', status: 'PUBLISHED' })]
    const { service, setSupplier, audit } = setup([tour, hotel, ship])
    const outcome = await service.link(actor(ALL), SITE, { supplierId: AAA, items: [tour, hotel, ship, tour].map((p) => item(p)) }, 'r')
    expect(outcome.failed).toEqual([])
    expect(outcome.done.map((d) => d.newCode)).toEqual([undefined, 'KS_AAA_002', undefined])
    expect(setSupplier).toHaveBeenCalledTimes(3)
    expect(setSupplier).toHaveBeenCalledWith(SITE, hotel, AAA, 'KS_AAA_002', 'u')
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'showroom_item.supplier_linked', entityId: ship.id, reason: 'AAA' }))
  })

  it('reports what it cannot save and lets the rest through', async () => {
    const [ok, coded, live, moved, broken, same] = [
      product(1),
      product(2, { supplierId: BBB, internalCode: 'MV_BBB_VN_001' }),
      product(3, { status: 'PUBLISHED' }),
      product(4, { supplierId: BBB }),
      product(5),
      product(6, { supplierId: AAA }),
    ]
    const save = vi.fn(async (_site: string, p: SourcedProduct) => {
      if (p.id === broken.id) throw AppError.validation('Nhà cung cấp không thuộc website của tour')
      return true
    })
    const { service, audit } = setup([ok, coded, live, moved, broken, same], save as never)
    const items = [item(ok), item(coded), item(live), item(moved, null), item(broken), item(same), item(product(7))]
    const outcome = await service.link(actor(ALL.filter((p) => p !== 'group_tour.publish')), SITE, { supplierId: AAA, items }, 'r')
    expect(outcome.done.map((d) => d.name)).toEqual([ok.name])
    expect(Object.fromEntries(outcome.failed.map((f) => [f.name, f.reason]))).toEqual({
      [coded.name]: expect.stringContaining('MV_BBB_VN_001'),
      [live.name]: expect.stringContaining('quyền đăng'),
      [moved.name]: expect.stringContaining('người khác sửa'),
      [broken.name]: 'Nhà cung cấp không thuộc website của tour',
      'Sản phẩm đã xóa': 'Sản phẩm không còn nữa',
    })
    expect(audit).toHaveBeenCalledTimes(1)
  })

  it('reports a change made between reading and saving', async () => {
    const { service } = setup([product(1)], vi.fn(async () => false))
    expect((await service.link(actor(ALL), SITE, { supplierId: AAA, items: [item(product(1))] }, 'r')).failed).toHaveLength(1)
  })

  it('refuses a stopped, missing or foreign supplier and a kind without rights', async () => {
    const { service, setSupplier } = setup([product(1)])
    for (const supplierId of [OLD, BBB, uuid(999)]) await expect(service.link(actor(ALL), SITE, { supplierId, items: [item(product(1))] }, 'r')).rejects.toThrow()
    await expect(service.link(actor(['supplier.read', 'combo.read', 'combo.manage']), SITE, { supplierId: AAA, items: [item(product(1))] }, 'r')).rejects.toThrow('quyền')
    await expect(service.link(actor(ALL), SITE, { supplierId: AAA, items: [] }, 'r')).rejects.toThrow()
    expect(setSupplier).not.toHaveBeenCalled()
  })

  it('takes a supplier off when no code was issued', async () => {
    const linked = product(1, { kind: 'COMBO', supplierId: AAA })
    const { service, setSupplier, audit } = setup([linked])
    expect((await service.link(actor(ALL), SITE, { supplierId: null, items: [item(linked)] }, 'r')).done).toHaveLength(1)
    expect(setSupplier).toHaveBeenCalledWith(SITE, linked, null, undefined, 'u')
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'combo.supplier_unlinked' }))
  })
})
