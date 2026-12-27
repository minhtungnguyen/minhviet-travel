import { AppError } from '@/shared/errors/app-error'
import { hasPermission, requirePermission, type ActorContext } from '@/shared/auth/guards'
import type { AuditLogger } from '@/modules/audit/domain/types'
import { supplierInputSchema } from '@/lib/suppliers/schema'
import type { SupplierRepository } from '@/lib/suppliers/repository'
import { supplierContactSchema, supplierTermsSchema } from '@/lib/suppliers/contacts-terms'
import { supplierCategorySchema, categoryKeyFromName } from '@/lib/suppliers/groups'

export const SUPPLIER_VIEW_PERMISSIONS = [
  'supplier.read',
  'supplier.manage',
  'supplier.docs.read',
  'supplier.rates.read',
  'supplier.docs.manage',
] as const

const NOT_READY = 'Danh sách nhà cung cấp chưa bật: cần chạy migration 0052 trên database.'
const NO_DETAILS = 'Phần này chưa bật: cần chạy SQL 0065 trên database.'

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

  /** Điều kiện cọc, hủy, xác nhận theo mảng (policies/0047). */
  static canReadTerms(actor: ActorContext) {
    return hasPermission(actor, 'supplier.terms.read')
  }

  static canEditTerms(actor: ActorContext) {
    return SupplierService.canReadTerms(actor) && hasPermission(actor, 'supplier.manage')
  }

  async list(actor: ActorContext, websiteId: string) {
    if (!SupplierService.canRead(actor)) throw AppError.forbidden('Bạn chưa có quyền xem nhà cung cấp (supplier.read).')
    const suppliers = await this.repository.list(websiteId)
    if (!suppliers) return null
    const [products, contacts] = await Promise.all([this.repository.linkedProducts(websiteId), this.repository.listContacts({ websiteId })])
    return suppliers.map((s) => {
      const mine = products.filter((p) => p.supplierId === s.id)
      const count = (kind: (typeof mine)[number]['kind']) => mine.filter((p) => p.kind === kind).length
      return {
        ...s,
        contacts: contacts.filter((c) => c.supplierId === s.id),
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

  /** Contacts and terms hang on a supplier of this website. */
  private async ownSupplier(actor: ActorContext, supplierId: string) {
    requirePermission(actor, 'supplier.manage')
    const supplier = await this.repository.findById(supplierId)
    if (!supplier) throw AppError.notFound('Supplier', supplierId)
    if (!this.repository.detailsReady) throw AppError.validation(NO_DETAILS)
    return supplier
  }

  // Names and numbers stay out of audit_logs: only which supplier and what kind of change.
  private audit(actor: ActorContext, websiteId: string, action: string, entityId: string, reason: string, requestId: string) {
    return this.auditLogger({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId, action, entityType: 'supplier', entityId, requestId, source: 'admin-ui', reason })
  }

  async saveContact(actor: ActorContext, supplierId: string, id: string | null, raw: unknown, requestId: string) {
    const supplier = await this.ownSupplier(actor, supplierId)
    const input = supplierContactSchema.parse(raw)
    await this.repository.saveContact(supplier.websiteId, supplierId, id, input)
    await this.audit(actor, supplier.websiteId, id ? 'supplier.contact.updated' : 'supplier.contact.created', supplierId, supplier.code, requestId)
  }

  async setContactArchived(actor: ActorContext, supplierId: string, id: string, archived: boolean, requestId: string) {
    const supplier = await this.ownSupplier(actor, supplierId)
    await this.repository.setContactArchived(supplierId, id, archived)
    await this.audit(actor, supplier.websiteId, archived ? 'supplier.contact.archived' : 'supplier.contact.restored', supplierId, supplier.code, requestId)
  }

  async saveTerms(actor: ActorContext, supplierId: string, raw: unknown, requestId: string) {
    requirePermission(actor, 'supplier.terms.read')
    const supplier = await this.ownSupplier(actor, supplierId)
    const input = supplierTermsSchema.parse(raw)
    if (!supplier.serviceTypes.includes(input.categoryKey)) throw AppError.validation('Nhà cung cấp này chưa thuộc nhóm đó. Chọn nhóm trước rồi nhập điều kiện.')
    await this.repository.saveTerms(supplier.websiteId, supplierId, input)
    await this.audit(actor, supplier.websiteId, 'supplier.terms.updated', supplierId, `${supplier.code} ${input.categoryKey}`, requestId)
  }

  async saveCategory(actor: ActorContext, websiteId: string, id: string | null, raw: unknown, requestId: string) {
    requirePermission(actor, 'supplier.manage')
    const input = supplierCategorySchema.parse(raw)
    const current = await this.repository.listCategories(websiteId)
    if (!current) throw AppError.validation(NO_DETAILS)
    if (id) await this.repository.updateCategory(websiteId, id, input)
    else await this.repository.createCategory(websiteId, { ...input, key: categoryKeyFromName(input.name, current.map((c) => c.key)) })
    await this.audit(actor, websiteId, id ? 'supplier.group.updated' : 'supplier.group.created', id ?? websiteId, input.name, requestId)
  }

  private async createOrFail(websiteId: string, input: Parameters<SupplierRepository['create']>[1], userId: string) {
    if ((await this.repository.list(websiteId)) === null) throw AppError.validation(NOT_READY)
    return this.repository.create(websiteId, input, userId)
  }
}
