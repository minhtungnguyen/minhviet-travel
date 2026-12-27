import { AppError } from '@/shared/errors/app-error'
import { hasPermission, requirePermission, type ActorContext } from '@/shared/auth/guards'
import type { AuditLogger } from '@/modules/audit/domain/types'
import { supplierInputSchema } from '@/lib/suppliers/schema'
import type { SupplierRepository } from '@/lib/suppliers/repository'

export const SUPPLIER_VIEW_PERMISSIONS = [
  'supplier.read',
  'supplier.manage',
  'supplier.docs.read',
  'supplier.rates.read',
  'supplier.docs.manage',
] as const

const NOT_READY = 'Danh sách nhà cung cấp chưa bật: cần chạy migration 0052 trên database.'

/**
 * Nhà cung cấp nội bộ. RLS (policies/0034) enforces the same rules again:
 * supplier.read to see, supplier.manage to add / edit. No delete: a
 * supplier is set "Ngừng dùng" so old tour codes keep their meaning.
 */
export class SupplierService {
  constructor(
    private readonly repository: SupplierRepository,
    private readonly auditLogger: AuditLogger,
  ) {}

  /** Any supplier permission shows the list (policies/0036: hồ sơ NCC users see supplier names too). */
  static canRead(actor: ActorContext) {
    return SUPPLIER_VIEW_PERMISSIONS.some((key) => hasPermission(actor, key))
  }

  /** May set the supplier of a tour / hotel (DB guards in policies/0034 and 0036). */
  static canPick(actor: ActorContext) {
    return hasPermission(actor, 'supplier.read') || hasPermission(actor, 'supplier.manage')
  }

  /**
   * RLS hides draft tours / hotels and every combo from people without these
   * permissions, so "chưa gắn sản phẩm" would be wrong for them.
   */
  static seesAllProducts(actor: ActorContext) {
    return ['group_tour.read', 'showroom.read', 'combo.read'].every((key) => hasPermission(actor, key))
  }

  async list(actor: ActorContext, websiteId: string) {
    if (!SupplierService.canRead(actor)) throw AppError.forbidden('Bạn chưa có quyền xem nhà cung cấp (supplier.read).')
    const suppliers = await this.repository.list(websiteId)
    if (!suppliers) return null
    const products = await this.repository.linkedProducts(websiteId)
    return suppliers.map((s) => {
      const mine = products.filter((p) => p.supplierId === s.id)
      const count = (kind: (typeof mine)[number]['kind']) => mine.filter((p) => p.kind === kind).length
      return {
        ...s,
        tourCount: count('TOUR'),
        hotelCount: count('HOTEL'),
        cruiseCount: count('CRUISE'),
        comboCount: count('COMBO'),
        productNames: mine.map((p) => p.name),
      }
    })
  }

  async save(actor: ActorContext, websiteId: string, id: string | null, raw: unknown, requestId: string) {
    requirePermission(actor, 'supplier.manage')
    const input = supplierInputSchema.parse(raw)
    if (id) {
      const existing = await this.repository.findById(id)
      if (!existing) throw AppError.notFound('Supplier', id)
      if (existing.websiteId !== websiteId) throw AppError.forbidden()
      await this.repository.update(id, input, actor.userId)
    }
    const savedId = id ?? (await this.createOrFail(websiteId, input, actor.userId))
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId,
      action: id ? 'supplier.updated' : 'supplier.created',
      entityType: 'supplier',
      entityId: savedId,
      requestId,
      source: 'admin-ui',
      reason: input.code,
    })
    return savedId
  }

  private async createOrFail(websiteId: string, input: Parameters<SupplierRepository['create']>[1], userId: string) {
    if ((await this.repository.list(websiteId)) === null) throw AppError.validation(NOT_READY)
    return this.repository.create(websiteId, input, userId)
  }
}
