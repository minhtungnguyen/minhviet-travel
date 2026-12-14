import { hasPermission, requirePermission, type ActorContext } from '@/shared/auth/guards'
import { AppError } from '@/shared/errors/app-error'
import type { AuditLogger } from '@/modules/audit/domain/types'
import { groupTourCostInputSchema } from '@/lib/group-tour-costs/schema'
import type { GroupTourCostRepository } from '@/lib/group-tour-costs/repository'

/**
 * Giá vốn tour ghép (owner 14/12/2026): only SUPER_ADMIN, CEO, CHIEF_ACCOUNTANT,
 * ACCOUNTANT via group_tour.cost.read / group_tour.cost.update (seed 0052).
 * finance.cost.read is NOT enough on purpose (7 roles hold it).
 */
export class GroupTourCostService {
  constructor(
    private readonly repository: GroupTourCostRepository,
    private readonly auditLogger: AuditLogger,
  ) {}

  static canRead(actor: ActorContext) {
    return hasPermission(actor, 'group_tour.cost.read') || hasPermission(actor, 'group_tour.cost.update')
  }

  static canUpdate(actor: ActorContext) {
    return hasPermission(actor, 'group_tour.cost.update')
  }

  async list(actor: ActorContext, tourId: string) {
    if (!GroupTourCostService.canRead(actor)) throw AppError.forbidden('Bạn chưa có quyền xem giá vốn.')
    return this.repository.list(tourId)
  }

  async save(actor: ActorContext, websiteId: string, tourId: string, raw: unknown, requestId: string) {
    requirePermission(actor, 'group_tour.cost.update')
    const input = groupTourCostInputSchema.parse(raw)
    if ((await this.repository.list(tourId)) === null) throw AppError.validation('Bảng giá vốn chưa bật: cần chạy migration 0052 trên database.')
    const id = await this.repository.save(tourId, input, actor.userId)
    // Audit records that the cost changed, never the numbers.
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId,
      action: 'group_tour.cost.updated',
      entityType: 'group_tour',
      entityId: tourId,
      requestId,
      source: 'admin-ui',
      reason: input.departureId ? `ngày ${input.departureId.slice(0, 8)}` : 'giá vốn chung',
    })
    return id
  }
}
