import { AppError } from '@/shared/errors/app-error'
import { hasPermission, requirePermission, requireWebsiteAccess, type ActorContext } from '@/shared/auth/guards'
import type { AuditLogger } from '@/modules/audit/domain/types'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import type { ShowroomRepository } from '@/modules/showroom/infrastructure/showroom.repository'
import {
  showroomAreaInputSchema,
  showroomAreaUpdateSchema,
  showroomItemInputSchema,
  type ShowroomKind,
} from '@/modules/showroom/schemas/showroom.schema'

/**
 * Admin-side rules for the showroom. The database enforces the same rules
 * again (RLS + `showroom_items_guard_publish`), so a bypass of this layer
 * still cannot publish without `showroom.publish`.
 */
export class ShowroomService {
  constructor(
    private readonly repository: ShowroomRepository,
    private readonly client: SupabaseClientLike,
    private readonly auditLogger: AuditLogger,
  ) {}

  private async checkWebsiteAccess(actor: ActorContext, websiteId: string) {
    const organizationId = await resolveWebsiteOrganizationId(this.client, websiteId)
    requireWebsiteAccess(actor, { id: websiteId, organizationId })
  }

  async listForAdmin(actor: ActorContext, websiteId: string, kind: ShowroomKind) {
    requirePermission(actor, 'showroom.read')
    const [items, areas] = await Promise.all([
      this.repository.listAll(websiteId, kind),
      this.repository.listAreas(websiteId, kind),
    ])
    return { items, areas }
  }

  async getForAdmin(actor: ActorContext, id: string) {
    requirePermission(actor, 'showroom.read')
    const item = await this.repository.findById(id)
    if (!item) throw AppError.notFound('ShowroomItem', id)
    return item
  }

  async save(actor: ActorContext, id: string | null, rawInput: unknown, requestId: string) {
    requirePermission(actor, 'showroom.manage')
    const input = showroomItemInputSchema.parse(rawInput)
    await this.checkWebsiteAccess(actor, input.websiteId)

    const existing = id ? await this.repository.findById(id) : null
    if (id && !existing) throw AppError.notFound('ShowroomItem', id)

    const touchesLive = input.status === 'PUBLISHED' || existing?.status === 'PUBLISHED'
    if (touchesLive && !hasPermission(actor, 'showroom.publish')) {
      throw AppError.forbidden('Bạn chưa có quyền đăng hoặc sửa mục đang hiển thị (showroom.publish). Hãy lưu nháp và nhờ quản lý duyệt.')
    }

    const itemId = id ?? (await this.repository.create(input, actor.userId))
    if (id) await this.repository.update(id, input, actor.userId)

    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: input.websiteId,
      action: id ? 'showroom.item.updated' : 'showroom.item.created',
      entityType: 'showroom_item',
      entityId: itemId,
      requestId,
      source: 'admin-ui',
    })
    return itemId
  }

  async remove(actor: ActorContext, id: string, requestId: string) {
    requirePermission(actor, 'showroom.manage')
    const existing = await this.repository.findById(id)
    if (!existing) throw AppError.notFound('ShowroomItem', id)
    await this.checkWebsiteAccess(actor, existing.websiteId)
    if (existing.status === 'PUBLISHED') requirePermission(actor, 'showroom.publish')
    await this.repository.softDelete(id, actor.userId)
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: existing.websiteId,
      action: 'showroom.item.deleted',
      entityType: 'showroom_item',
      entityId: id,
      requestId,
      source: 'admin-ui',
    })
  }

  async createArea(actor: ActorContext, rawInput: unknown, requestId: string) {
    requirePermission(actor, 'showroom.manage')
    const input = showroomAreaInputSchema.parse(rawInput)
    await this.checkWebsiteAccess(actor, input.websiteId)
    const areaId = await this.repository.createArea(input)
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: input.websiteId,
      action: 'showroom.area.created',
      entityType: 'showroom_area',
      entityId: areaId,
      requestId,
      source: 'admin-ui',
    })
    return areaId
  }

  async updateArea(actor: ActorContext, id: string, rawInput: unknown, requestId: string) {
    requirePermission(actor, 'showroom.manage')
    const input = showroomAreaUpdateSchema.parse(rawInput)
    await this.checkWebsiteAccess(actor, input.websiteId)
    const found = await this.repository.updateArea(id, input)
    if (!found) throw new AppError('NOT_FOUND', 'Không tìm thấy khu vực này.')
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: input.websiteId,
      action: 'showroom.area.updated',
      entityType: 'showroom_area',
      entityId: id,
      requestId,
      source: 'admin-ui',
    })
  }
}
