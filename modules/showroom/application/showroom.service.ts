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
import { findMoneyText } from '@/lib/showroom/hotel-spec'
import { SupplierService } from '@/lib/suppliers/service'
import { cruiseGroupOf } from '@/lib/showroom/cruise-groups'
import {
  ADMIN_PAGE_SIZE,
  MIN_PHOTOS,
  STATUS_FILTERS,
  computeShowroomStats,
  matchAreaIds,
  searchWords,
  type ShowroomAdminFilters,
} from '@/lib/showroom/admin-filters'

/** Next free KS_<KÝ HIỆU>_NNN from the codes already used. */
export function nextHotelCode(supplierCode: string, usedCodes: string[]) {
  const prefix = `KS_${supplierCode}_`
  const max = usedCodes
    .filter((code) => code.startsWith(prefix))
    .map((code) => Number(code.slice(prefix.length)))
    .filter((n) => Number.isInteger(n))
    .reduce((a, b) => Math.max(a, b), 0)
  return `${prefix}${String(max + 1).padStart(3, '0')}`
}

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

  /**
   * Admin list with search, filters, stats and paging (mục F). Areas come
   * first because the area filter, the cruise group and the search by area
   * name are all resolved to area ids before the item query.
   */
  async listAdminPage(actor: ActorContext, websiteId: string, filters: ShowroomAdminFilters) {
    requirePermission(actor, 'showroom.read')
    const kind = filters.kind
    const [areas, statRows, otherKindCount] = await Promise.all([
      this.repository.listAreas(websiteId, kind),
      this.repository.listAdminStats(websiteId, kind, MIN_PHOTOS),
      this.repository.countItems(websiteId, kind === 'HOTEL' ? 'CRUISE' : 'HOTEL'),
    ])
    const stats = computeShowroomStats(statRows)

    let areaIds: string[] | undefined
    if (filters.area) areaIds = areas.filter((area) => area.slug === filters.area).map((area) => area.id)
    if (filters.group) {
      const inGroup = areas.filter((area) => (cruiseGroupOf(area) === 'RIVER') === (filters.group === 'song')).map((area) => area.id)
      areaIds = areaIds ? areaIds.filter((id) => inGroup.includes(id)) : inGroup
    }

    const { rows, total } = await this.repository.listAdminPage(websiteId, kind, {
      status: STATUS_FILTERS.find((option) => option.value === filters.status)?.status,
      propertyType: filters.type,
      stars: filters.stars,
      supplierId: filters.supplier && SupplierService.canPick(actor) ? filters.supplier : undefined,
      areaIds,
      onlyIds: filters.missingPhotos ? stats.missingPhotoIds : undefined,
      words: searchWords(filters.q).map((word) => ({ ...word, areaIds: matchAreaIds(areas, word.name) })),
      page: filters.page,
      pageSize: ADMIN_PAGE_SIZE,
    })
    const counts = { [kind]: stats.total, [kind === 'HOTEL' ? 'CRUISE' : 'HOTEL']: otherKindCount } as Record<ShowroomKind, number>
    return { areas, stats, rows, total, counts }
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

    if (input.kind === 'HOTEL') {
      // Rates never reach the web: 3 TA contracts forbid publishing them (design §8, "lộ giá").
      const money = findMoneyText(input.spec)
      if (money) {
        throw new AppError('VALIDATION_ERROR', `Thẻ thông số có số tiền ("${money.text.slice(0, 80)}" ở ${money.path}). Web không ghi giá: viết chữ, ví dụ "Có phụ thu, Minh Việt báo kèm giá".`)
      }
      if (input.starRating && !input.starBasis) input.starBasis = 'UNVERIFIED'
      if (!input.starRating) input.starBasis = undefined
      if (input.status === 'PUBLISHED' && !input.propertyType) {
        throw new AppError('VALIDATION_ERROR', 'Chọn Loại hình (khách sạn, resort, bungalow, homestay...) trước khi đăng.')
      }
    } else {
      input.propertyType = undefined
      input.starRating = undefined
      input.starBasis = undefined
    }

    // Supplier + internal code: only people who may pick a supplier (DB guard, policies/0036).
    // Others keep whatever is saved: the columns are left out of the write.
    const writeSupplier = SupplierService.canPick(actor)
    if (writeSupplier) {
      if (existing?.internalCode) {
        input.internalCode = existing.internalCode
        if (input.supplierId !== existing.supplierId) {
          throw new AppError('VALIDATION_ERROR', `Khách sạn đã có mã ${existing.internalCode} theo nhà cung cấp chính, không đổi nhà cung cấp chính được.`)
        }
      } else if (input.supplierId && input.kind === 'HOTEL') {
        const code = await this.repository.supplierCode(input.websiteId, input.supplierId)
        if (!code) throw new AppError('VALIDATION_ERROR', 'Nhà cung cấp không thuộc website này.')
        input.internalCode = nextHotelCode(code, await this.repository.usedInternalCodes(input.websiteId, `KS_${code}_`))
      } else {
        input.internalCode = undefined
      }
    }

    const touchesLive = input.status === 'PUBLISHED' || existing?.status === 'PUBLISHED'
    if (touchesLive && !hasPermission(actor, 'showroom.publish')) {
      throw AppError.forbidden('Bạn chưa có quyền đăng hoặc sửa mục đang hiển thị (showroom.publish). Hãy lưu nháp và nhờ quản lý duyệt.')
    }

    const options = { supplier: writeSupplier }
    const itemId = id ?? (await this.repository.create(input, actor.userId, options))
    if (id) await this.repository.update(id, input, actor.userId, options)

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
