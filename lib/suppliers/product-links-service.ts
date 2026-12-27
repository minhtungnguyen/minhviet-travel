import { z } from 'zod'
import { AppError } from '@/shared/errors/app-error'
import { hasPermission, requireWebsiteAccess, type ActorContext } from '@/shared/auth/guards'
import type { AuditLogger } from '@/modules/audit/domain/types'
import type { ProductLinkRepository } from '@/lib/suppliers/product-links-repository'
import type { SupplierRepository } from '@/lib/suppliers/repository'
import { SupplierService } from '@/lib/suppliers/service'
import { PRODUCT_KINDS, PRODUCT_KIND_INFO, lockReason, planLinks, productKey, suggestSuppliers, type ProductKind, type ProductLinkRow } from '@/lib/suppliers/product-links'

const linkRequestSchema = z.object({
  /** null = take the supplier off. */
  supplierId: z.uuid().nullable(),
  items: z
    .array(z.object({ kind: z.enum(PRODUCT_KINDS), id: z.uuid(), /** The supplier the person saw. */ seenSupplierId: z.uuid().nullable() }))
    .min(1, 'Chưa chọn sản phẩm nào')
    .max(300, 'Mỗi lần lưu tối đa 300 sản phẩm'),
})
export type LinkRequest = z.input<typeof linkRequestSchema>
export type LinkOutcome = { done: { key: string; kind: ProductKind; name: string; newCode?: string }[]; failed: { key: string; name: string; reason: string }[] }

const ENTITY: Record<ProductKind, string> = { TOUR: 'group_tour', HOTEL: 'showroom_item', CRUISE: 'showroom_item', COMBO: 'combo' }
const CHANGED = 'Vừa có người khác sửa, tải lại trang rồi thử lại'
const AT_ONCE = 8

/** Gắn nhà cung cấp hàng loạt. Same rights as the form of each product: <kind>.manage, and <kind>.publish while it is on the web. */
export class ProductLinkService {
  constructor(
    private readonly products: ProductLinkRepository,
    private readonly suppliers: Pick<SupplierRepository, 'findById'>,
    private readonly organizationIdOf: (websiteId: string) => Promise<string>,
    private readonly auditLogger: AuditLogger,
  ) {}

  /** Kinds this person may link; none = the screen is not for them. */
  static kinds(actor: ActorContext): ProductKind[] {
    if (!SupplierService.canPick(actor)) return []
    return PRODUCT_KINDS.filter((k) => ['read', 'manage'].every((right) => hasPermission(actor, `${PRODUCT_KIND_INFO[k].permission}.${right}`)))
  }

  private static canPublish(actor: ActorContext, kind: ProductKind) {
    return hasPermission(actor, `${PRODUCT_KIND_INFO[kind].permission}.publish`)
  }

  private async load(actor: ActorContext, websiteId: string, kinds: ProductKind[]) {
    if (kinds.length === 0) throw AppError.forbidden('Bạn chưa có quyền gắn nhà cung cấp cho sản phẩm.')
    requireWebsiteAccess(actor, { id: websiteId, organizationId: await this.organizationIdOf(websiteId) })
    const [lists, usedHotelCodes] = await Promise.all([
      Promise.all(kinds.map((kind) => this.products.products(websiteId, kind))),
      kinds.includes('HOTEL') ? this.products.usedHotelCodes(websiteId) : [],
    ])
    return { products: lists.flat(), usedHotelCodes }
  }

  async list(actor: ActorContext, websiteId: string): Promise<{ rows: ProductLinkRow[]; usedHotelCodes: string[] }> {
    const { products, usedHotelCodes } = await this.load(actor, websiteId, ProductLinkService.kinds(actor))
    const hints = suggestSuppliers(products)
    // Field by field: sourceRef (the supplier's file name) stays on the server.
    const rows = products.map((p) => ({
      id: p.id,
      kind: p.kind,
      name: p.name,
      status: p.status,
      supplierId: p.supplierId,
      internalCode: p.internalCode,
      locked: lockReason(p, ProductLinkService.canPublish(actor, p.kind)),
      suggestedSupplierId: hints.get(productKey(p)),
    }))
    return { rows, usedHotelCodes }
  }

  /** Each product is saved on its own: one that cannot be saved is reported and the others go through. */
  async link(actor: ActorContext, websiteId: string, raw: unknown, requestId: string): Promise<LinkOutcome> {
    const { supplierId, items } = linkRequestSchema.parse(raw)
    const allowed = ProductLinkService.kinds(actor)
    const kinds = [...new Set(items.map((i) => i.kind))]
    if (kinds.some((k) => !allowed.includes(k))) throw AppError.forbidden('Bạn chưa có quyền sửa loại sản phẩm này.')

    const supplier = supplierId ? await this.suppliers.findById(supplierId) : null
    if (supplierId && supplier?.websiteId !== websiteId) throw AppError.validation('Không tìm thấy nhà cung cấp này.')
    if (supplier && supplier.status !== 'ACTIVE') throw AppError.validation('Nhà cung cấp này đã ngừng dùng.')

    const { products, usedHotelCodes } = await this.load(actor, websiteId, kinds)
    const current = new Map(products.map((p) => [productKey(p), p]))
    const outcome: LinkOutcome = { done: [], failed: [] }
    const ready = [...new Map(items.map((i) => [productKey(i), i]))].flatMap(([key, item]) => {
      const product = current.get(key)
      const reason = !product
        ? 'Sản phẩm không còn nữa'
        : (lockReason(product, ProductLinkService.canPublish(actor, product.kind)) ?? ((product.supplierId ?? null) !== item.seenSupplierId ? CHANGED : undefined))
      if (product && !reason) return (product.supplierId ?? null) === supplierId ? [] : [product]
      outcome.failed.push({ key, name: product?.name ?? 'Sản phẩm đã xóa', reason: reason ?? CHANGED })
      return []
    })

    const plans = planLinks(ready, supplier?.code ?? null, usedHotelCodes)
    for (let i = 0; i < plans.length; i += AT_ONCE) {
      await Promise.all(
        plans.slice(i, i + AT_ONCE).map(async ({ product, newCode }) => {
          const [key, name] = [productKey(product), product.name]
          try {
            if (!(await this.products.setSupplier(websiteId, product, supplierId, newCode, actor.userId))) {
              outcome.failed.push({ key, name, reason: CHANGED })
              return
            }
          } catch (error) {
            outcome.failed.push({ key, name, reason: error instanceof AppError ? error.message : 'Có lỗi xảy ra, thử lại sau' })
            return
          }
          outcome.done.push({ key, kind: product.kind, name, newCode })
          await this.auditLogger({
            actorUserId: actor.userId,
            organizationId: actor.organizationId,
            websiteId,
            action: supplier ? `${ENTITY[product.kind]}.supplier_linked` : `${ENTITY[product.kind]}.supplier_unlinked`,
            entityType: ENTITY[product.kind],
            entityId: product.id,
            requestId,
            source: 'admin-ui',
            reason: supplier?.code,
          })
        }),
      )
    }
    return outcome
  }
}
