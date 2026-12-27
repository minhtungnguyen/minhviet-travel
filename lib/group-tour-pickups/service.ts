import { AppError } from '@/shared/errors/app-error'
import { hasPermission, requirePermission, requireWebsiteAccess, type ActorContext } from '@/shared/auth/guards'
import type { AuditLogger } from '@/modules/audit/domain/types'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import type { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import { slugify } from '@/lib/group-tours/slugify'
import type { PickupRepository } from '@/lib/group-tour-pickups/repository'
import { pickupAreaInputSchema, pickupCostInputSchema, pickupListSchema, pickupPlaceInputSchema } from '@/lib/group-tour-pickups/schema'

const NOT_READY = 'Danh mục điểm đón chưa bật: cần chạy migration 0062 trên database.'
const PUBLISH_DENIED = 'Bạn chưa có quyền sửa tour đang hiển thị (group_tour.publish). Hãy nhờ quản lý.'
const same = (a: string, b: string) => slugify(a) === slugify(b)

/**
 * Điểm đón tour ghép. No new permission: group_tour.manage to edit,
 * group_tour.publish as well when the tour is live, group_tour.cost.* for
 * giá vốn. RLS (policies/0044) enforces the same rules again.
 */
export class PickupService {
  constructor(
    private readonly repository: PickupRepository,
    private readonly tours: Pick<GroupTourRepository, 'findById'>,
    private readonly client: SupabaseClientLike,
    private readonly auditLogger: AuditLogger,
  ) {}

  private async checkWebsite(actor: ActorContext, websiteId: string) {
    requireWebsiteAccess(actor, { id: websiteId, organizationId: await resolveWebsiteOrganizationId(this.client, websiteId) })
  }

  private async loadTour(actor: ActorContext, tourId: string) {
    const tour = await this.tours.findById(tourId)
    if (!tour) throw AppError.notFound('GroupTour', tourId)
    await this.checkWebsite(actor, tour.websiteId)
    return tour
  }

  private async loadCatalogue(websiteId: string) {
    const catalogue = await this.repository.catalogue(websiteId)
    if (!catalogue) throw AppError.validation(NOT_READY)
    return catalogue
  }

  private audit(actor: ActorContext, websiteId: string, action: string, entityType: string, entityId: string, requestId: string, reason: string) {
    return this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId,
      action,
      entityType,
      entityId,
      requestId,
      source: 'admin-ui',
      reason,
    })
  }

  async listForTour(actor: ActorContext, tourId: string) {
    requirePermission(actor, 'group_tour.read')
    return this.repository.listForTour(tourId)
  }

  async saveForTour(actor: ActorContext, tourId: string, raw: unknown, requestId: string) {
    requirePermission(actor, 'group_tour.manage')
    const list = pickupListSchema.parse(raw)
    const tour = await this.loadTour(actor, tourId)
    if (tour.status === 'PUBLISHED' && !hasPermission(actor, 'group_tour.publish')) throw AppError.forbidden(PUBLISH_DENIED)

    const { areas, places } = await this.loadCatalogue(tour.websiteId)
    const existing = await this.repository.listForTour(tourId)
    const known = new Set(existing.map((p) => p.id))
    const seen = new Set<string>()
    list.forEach((p, i) => {
      const where = `Điểm đón ${i + 1}`
      if (p.id && (!known.has(p.id) || seen.has(p.id))) {
        throw AppError.validation(`${where}: điểm này vừa được người khác xóa hoặc đổi. Tải lại trang rồi sửa tiếp.`)
      }
      if (p.id) seen.add(p.id)
      if (!areas.some((a) => a.id === p.areaId)) throw AppError.validation(`${where}: khu vực không có trong danh mục`)
      if (p.placeId && !places.some((x) => x.id === p.placeId && x.areaId === p.areaId)) {
        throw AppError.validation(`${where}: địa điểm không thuộc khu vực đã chọn`)
      }
    })
    // Write first, delete after: a failed write never leaves the tour without its points.
    await this.repository.writeForTour(tourId, list)
    const removed = existing.filter((p) => !seen.has(p.id)).map((p) => p.id)
    await this.repository.deletePoints(tourId, removed)
    await this.audit(actor, tour.websiteId, 'group_tour.pickups_updated', 'group_tour', tourId, requestId, `${list.length} điểm, bỏ ${removed.length}`)
    return tour
  }

  async saveArea(actor: ActorContext, websiteId: string, id: string | null, raw: unknown, requestId: string) {
    requirePermission(actor, 'group_tour.manage')
    const input = pickupAreaInputSchema.parse(raw)
    await this.checkWebsite(actor, websiteId)
    const { areas } = await this.loadCatalogue(websiteId)
    if (id && !areas.some((a) => a.id === id)) throw AppError.notFound('PickupArea', id)
    const slug = slugify(input.name, 80)
    if (!slug) throw AppError.validation('Tên khu vực cần có chữ hoặc số')
    if (areas.some((a) => a.id !== id && (same(a.name, input.name) || (!id && a.slug === slug)))) {
      throw AppError.validation(`Khu vực "${input.name}" đã có trong danh mục`)
    }
    const savedId = await this.repository.saveArea(websiteId, id, input, slug, actor.userId)
    await this.audit(actor, websiteId, id ? 'pickup_area.updated' : 'pickup_area.created', 'pickup_area', savedId, requestId, input.name)
    return savedId
  }

  async savePlace(actor: ActorContext, websiteId: string, id: string | null, raw: unknown, requestId: string) {
    requirePermission(actor, 'group_tour.manage')
    const input = pickupPlaceInputSchema.parse(raw)
    await this.checkWebsite(actor, websiteId)
    const { areas, places } = await this.loadCatalogue(websiteId)
    if (!areas.some((a) => a.id === input.areaId)) throw AppError.validation('Khu vực không có trong danh mục')
    const existing = id ? places.find((p) => p.id === id) : undefined
    if (id && !existing) throw AppError.notFound('PickupPlace', id)
    if (existing && existing.areaId !== input.areaId && (await this.repository.usage(websiteId))[existing.id]) {
      throw AppError.validation('Địa điểm đang được tour dùng nên không đổi khu vực được. Hãy thêm địa điểm mới.')
    }
    if (places.some((p) => p.id !== id && p.areaId === input.areaId && same(p.name, input.name))) {
      throw AppError.validation(`Địa điểm "${input.name}" đã có trong khu vực này`)
    }
    // A hidden place is never the one the form suggests.
    const savedId = await this.repository.savePlace(id, { ...input, isDefault: input.isDefault && input.isActive }, actor.userId)
    await this.audit(actor, websiteId, id ? 'pickup_place.updated' : 'pickup_place.created', 'pickup_place', savedId, requestId, input.name)
    return savedId
  }

  static canReadCosts(actor: ActorContext) {
    return hasPermission(actor, 'group_tour.cost.read') || hasPermission(actor, 'group_tour.cost.update')
  }

  async listCosts(actor: ActorContext, pickupIds: string[]) {
    if (!PickupService.canReadCosts(actor)) throw AppError.forbidden('Bạn chưa có quyền xem giá vốn.')
    return this.repository.listCosts(pickupIds)
  }

  async saveCost(actor: ActorContext, tourId: string, raw: unknown, requestId: string) {
    requirePermission(actor, 'group_tour.cost.update')
    const input = pickupCostInputSchema.parse(raw)
    const tour = await this.loadTour(actor, tourId)
    if (!(await this.repository.listForTour(tourId)).some((p) => p.id === input.pickupId)) {
      throw AppError.validation('Điểm đón không thuộc tour này. Tải lại trang rồi thử lại.')
    }
    await this.repository.saveCost(input, actor.userId)
    // Audit records that the cost changed, never the numbers.
    await this.audit(actor, tour.websiteId, 'group_tour.cost.updated', 'group_tour', tourId, requestId, 'giá vốn theo điểm đón')
  }
}
