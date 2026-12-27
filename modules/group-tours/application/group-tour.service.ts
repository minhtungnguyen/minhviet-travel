import { AppError } from '@/shared/errors/app-error'
import { hasPermission, requirePermission, requireWebsiteAccess, type ActorContext } from '@/shared/auth/guards'
import type { AuditLogger } from '@/modules/audit/domain/types'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import type { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import { groupTourInputSchema, type GroupTourInput, type GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'
import { mergeDepartures, type CsvDepartureRow, type ImportFile } from '@/lib/group-tours/import-format'
import { slugify } from '@/lib/group-tours/slugify'
import { nextInternalCode } from '@/lib/group-tours/pricing'
import { withInternalCodePrefix } from '@/lib/group-tours/tour-code'
import { groupMembers, proposeGroupKey } from '@/lib/group-tours/compare'
import type { GroupTourDeparture, TourSpec } from '@/modules/group-tours/schemas/group-tour.schema'

const SUPPLIER_READERS = ['supplier.read', 'supplier.manage']

const PUBLISH_DENIED =
  'Bạn chưa có quyền đăng hoặc sửa tour đang hiển thị (group_tour.publish). Hãy lưu nháp và nhờ quản lý duyệt.'

export type ImportSummary = {
  created: { name: string; id: string }[]
  updated: { name: string; id: string }[]
  skipped: { name: string; reason: string }[]
}

/** A saved code never changes; a new one always starts with MV_. */
const issuedCode = (saved: string | undefined, requested: string | undefined) => saved ?? (requested && withInternalCodePrefix(requested))

/**
 * Admin-side rules for tour ghép. The database enforces the same rules
 * again (RLS + `group_tours_guard_publish` + departure write check), so a
 * bypass of this layer still cannot publish without `group_tour.publish`.
 */
export class GroupTourService {
  constructor(
    private readonly repository: GroupTourRepository,
    private readonly client: SupabaseClientLike,
    private readonly auditLogger: AuditLogger,
  ) {}

  private async checkWebsiteAccess(actor: ActorContext, websiteId: string) {
    const organizationId = await resolveWebsiteOrganizationId(this.client, websiteId)
    requireWebsiteAccess(actor, { id: websiteId, organizationId })
  }

  async listForAdmin(actor: ActorContext, websiteId: string, market?: GroupTourMarket) {
    requirePermission(actor, 'group_tour.read')
    return this.repository.listAll(websiteId, market)
  }

  async listForAdminTable(actor: ActorContext, websiteId: string, today: string) {
    requirePermission(actor, 'group_tour.read')
    return this.repository.listForAdminTable(websiteId, today)
  }

  async getForAdmin(actor: ActorContext, id: string) {
    requirePermission(actor, 'group_tour.read')
    const tour = await this.repository.findById(id)
    if (!tour) throw AppError.notFound('GroupTour', id)
    return tour
  }

  private async write(actor: ActorContext, id: string | null, input: GroupTourInput) {
    const itemId = id ?? (await this.repository.create(input, actor.userId))
    if (id) await this.repository.update(id, input, actor.userId)
    await this.repository.replaceDepartures(itemId, input.departures)
    return itemId
  }

  async save(actor: ActorContext, id: string | null, rawInput: unknown, requestId: string) {
    requirePermission(actor, 'group_tour.manage')
    const input = groupTourInputSchema.parse(rawInput)
    await this.checkWebsiteAccess(actor, input.websiteId)

    const existing = id ? await this.repository.findById(id) : null
    if (id && !existing) throw AppError.notFound('GroupTour', id)

    if (existing?.internalCode && withInternalCodePrefix(input.internalCode ?? '') !== withInternalCodePrefix(existing.internalCode)) {
      throw AppError.validation(`Mã nội bộ ${existing.internalCode} đã cấp thì giữ nguyên, không đổi hay xóa được.`)
    }
    // A form opened before the codes got their MV_ prefix still saves: the stored code wins.
    input.internalCode = issuedCode(existing?.internalCode, input.internalCode)
    if (input.supplierId !== existing?.supplierId && input.supplierId && !SUPPLIER_READERS.some((p) => hasPermission(actor, p))) {
      throw AppError.forbidden('Bạn chưa có quyền chọn nhà cung cấp (supplier.read).')
    }

    const touchesLive = input.status === 'PUBLISHED' || existing?.status === 'PUBLISHED'
    if (touchesLive && !hasPermission(actor, 'group_tour.publish')) throw AppError.forbidden(PUBLISH_DENIED)

    // Nhóm cùng hành trình, "Bỏ qua" và nhãn khuyên chọn belong to the group panel
    // (bước D1); the tour form keeps what the panel saved, even from an older copy.
    if (existing) {
      input.compareGroup = existing.compareGroup
      input.spec = withPanelKeys(input.spec, existing.spec)
    }

    const itemId = await this.write(actor, id, input)
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: input.websiteId,
      action: id ? 'group_tour.updated' : 'group_tour.created',
      entityType: 'group_tour',
      entityId: itemId,
      requestId,
      source: 'admin-ui',
    })
    return itemId
  }

  // Bước D1: nhóm cùng hành trình -------------------------------------------------

  private async loadForGroup(actor: ActorContext, id: string) {
    const tour = await this.repository.findById(id)
    if (!tour) throw AppError.notFound('GroupTour', id)
    await this.checkWebsiteAccess(actor, tour.websiteId)
    if (tour.status === 'PUBLISHED' && !hasPermission(actor, 'group_tour.publish')) throw AppError.forbidden(PUBLISH_DENIED)
    return tour
  }

  private async auditGroup(actor: ActorContext, tour: { id: string; websiteId: string }, reason: string, requestId: string) {
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: tour.websiteId,
      action: 'group_tour.compare_updated',
      entityType: 'group_tour',
      entityId: tour.id,
      requestId,
      source: 'admin-ui',
      reason,
    })
  }

  /** "Đồng ý" on a suggestion, or "Thêm vào nhóm" by hand: both tours end up in one group. */
  async joinGroup(actor: ActorContext, id: string, otherId: string, requestId: string) {
    requirePermission(actor, 'group_tour.manage')
    if (id === otherId) throw AppError.validation('Chọn một tour khác để gom nhóm')
    const [tour, other] = [await this.loadForGroup(actor, id), await this.loadForGroup(actor, otherId)]
    if (tour.websiteId !== other.websiteId || tour.market !== other.market) throw AppError.validation('Chỉ gom tour cùng website và cùng loại (quốc tế hoặc trong nước)')
    const all = await this.repository.listAll(tour.websiteId)
    const key = proposeGroupKey(tour, other, all.map((t) => t.compareGroup).filter((k): k is string => Boolean(k)))
    // Leaving an old group also drops its "khuyên chọn" label, so one group never has two.
    for (const t of [tour, other]) {
      if (t.compareGroup === key) continue
      await this.repository.updateCompare(t.id, { compareGroup: key, spec: dropKey(t.spec, 'recommendedReason') }, actor.userId)
    }
    await this.auditGroup(actor, tour, `join ${key} with ${other.id}`, requestId)
    return key
  }

  /** "Bỏ qua": remembered on this tour so the pair is not suggested again. */
  async skipSuggestion(actor: ActorContext, id: string, otherId: string, requestId: string) {
    requirePermission(actor, 'group_tour.manage')
    const tour = await this.loadForGroup(actor, id)
    const skip = [...new Set([...(tour.spec?.compareSkip ?? []), otherId])].slice(-100)
    await this.repository.updateCompare(id, { spec: { ...(tour.spec ?? {}), compareSkip: skip } }, actor.userId)
    await this.auditGroup(actor, tour, `skip ${otherId}`, requestId)
  }

  /** "Tách khỏi nhóm". */
  async leaveGroup(actor: ActorContext, id: string, requestId: string) {
    requirePermission(actor, 'group_tour.manage')
    const tour = await this.loadForGroup(actor, id)
    if (!tour.compareGroup) return
    await this.repository.updateCompare(id, { compareGroup: null, spec: dropKey(tour.spec, 'recommendedReason') }, actor.userId)
    await this.auditGroup(actor, tour, `leave ${tour.compareGroup}`, requestId)
  }

  /**
   * "Minh Việt khuyên chọn": exactly one tour per group, always with a reason.
   * reason null = bỏ nhãn. Setting it moves the label off the other tours of the group.
   */
  async setRecommended(actor: ActorContext, id: string, reason: string | null, requestId: string) {
    requirePermission(actor, 'group_tour.manage')
    const tour = await this.loadForGroup(actor, id)
    const text = reason?.trim() ?? ''
    if (reason !== null) {
      if (!tour.compareGroup) throw AppError.validation('Tour cần ở trong một nhóm cùng hành trình trước khi gắn nhãn khuyên chọn')
      if (text.length < 5 || text.length > 160) throw AppError.validation('Ghi lý do khuyên chọn từ 5 đến 160 ký tự, vd "Cân bằng giá và số điểm, không ghé mua sắm"')
      const others = groupMembers(tour, await this.repository.listAll(tour.websiteId)).filter((t) => t.id !== id && t.spec?.recommendedReason)
      for (const other of others) {
        await this.loadForGroup(actor, other.id)
        await this.repository.updateCompare(other.id, { spec: dropKey(other.spec, 'recommendedReason') }, actor.userId)
      }
      await this.repository.updateCompare(id, { spec: { ...(tour.spec ?? {}), recommendedReason: text } }, actor.userId)
    } else {
      await this.repository.updateCompare(id, { spec: dropKey(tour.spec, 'recommendedReason') }, actor.userId)
    }
    await this.auditGroup(actor, tour, reason === null ? 'recommended off' : 'recommended on', requestId)
  }

  /**
   * Next free internal code for a supplier ký hiệu + country: MV_DSV_TQ_001,
   * MV_DSV_TQ_002... Counts hidden tours too, so a number is never reused.
   * The unique index (migration 0052) still refuses a code taken in between.
   */
  async suggestInternalCode(actor: ActorContext, websiteId: string, supplierCode: string, countryCode: string) {
    requirePermission(actor, 'group_tour.manage')
    if (!SUPPLIER_READERS.some((p) => hasPermission(actor, p))) throw AppError.forbidden('Bạn chưa có quyền chọn nhà cung cấp (supplier.read).')
    await this.checkWebsiteAccess(actor, websiteId)
    if (!/^[A-Z0-9]{2,10}$/.test(supplierCode) || !/^[A-Z]{2,3}$/.test(countryCode)) throw AppError.validation('Ký hiệu nhà cung cấp hoặc mã nước chưa đúng')
    const used = await this.repository.listInternalCodes(websiteId, `${supplierCode}_${countryCode}_`)
    return nextInternalCode(supplierCode, countryCode, used)
  }

  async remove(actor: ActorContext, id: string, requestId: string) {
    requirePermission(actor, 'group_tour.manage')
    const existing = await this.repository.findById(id)
    if (!existing) throw AppError.notFound('GroupTour', id)
    await this.checkWebsiteAccess(actor, existing.websiteId)
    if (existing.status === 'PUBLISHED') requirePermission(actor, 'group_tour.publish')
    await this.repository.softDelete(id, actor.userId)
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: existing.websiteId,
      action: 'group_tour.deleted',
      entityType: 'group_tour',
      entityId: id,
      requestId,
      source: 'admin-ui',
    })
  }

  /**
   * Bulk import (AI Import). New tours are created as drafts. An existing
   * tour (same code, or same market + slug) gets its content replaced and
   * its dates merged by date; its status is kept. Tours that are live need
   * `group_tour.publish`, otherwise they are skipped and reported.
   */
  async importTours(actor: ActorContext, websiteId: string, file: ImportFile, requestId: string): Promise<ImportSummary> {
    requirePermission(actor, 'group_tour.manage')
    await this.checkWebsiteAccess(actor, websiteId)
    const canPublish = hasPermission(actor, 'group_tour.publish')
    const summary: ImportSummary = { created: [], updated: [], skipped: [] }

    for (const [index, tour] of file.tours.entries()) {
      const slug = tour.slug ?? slugify(tour.name)
      try {
        const existing = await this.repository.findForImport(websiteId, tour.market, tour.code, slug)
        if (existing?.status === 'PUBLISHED' && !canPublish) {
          summary.skipped.push({ name: tour.name, reason: 'Tour đang hiển thị, cần quyền đăng (group_tour.publish)' })
          continue
        }
        const input = groupTourInputSchema.parse({
          ...tour,
          websiteId,
          slug: existing?.slug ?? slug,
          status: existing?.status ?? 'DRAFT',
          position: tour.position ?? existing?.position ?? 1000 + index,
          isFeatured: tour.isFeatured ?? existing?.isFeatured ?? false,
          internalNote: tour.internalNote ?? existing?.internalNote,
          // Re-importing a file must not wipe what staff set by hand (supplier, code, %, ưu đãi nhóm).
          supplierId: existing?.supplierId ?? tour.supplierId,
          internalCode: issuedCode(existing?.internalCode, tour.internalCode),
          childPercent: tour.childPercent ?? existing?.childPercent,
          infantPercent: tour.infantPercent ?? existing?.infantPercent,
          infantAgeUnder: tour.infantAgeUnder ?? existing?.infantAgeUnder,
          childAgeUnder: tour.childAgeUnder ?? existing?.childAgeUnder,
          groupDiscounts: tour.groupDiscounts?.length ? tour.groupDiscounts : existing?.groupDiscounts,
          compareGroup: existing?.compareGroup ?? tour.compareGroup,
          spec: tour.spec ?? existing?.spec,
          // Bước C: visa text may come from the file; ảnh mẫu hộ chiếu and forms are picked by staff.
          visaInfo: tour.visaInfo ?? existing?.visaInfo,
          passportSample: existing?.passportSample ?? tour.passportSample,
          downloadForms: existing?.downloadForms?.length ? existing.downloadForms : tour.downloadForms,
          sourceRef: tour.sourceRef ?? existing?.sourceRef ?? 'Nhập hàng loạt',
          departures: mergeDepartures(existing?.departures ?? [], tour.departures),
        })
        const id = await this.write(actor, existing?.id ?? null, input)
        ;(existing ? summary.updated : summary.created).push({ name: tour.name, id })
      } catch (error) {
        summary.skipped.push({ name: tour.name, reason: error instanceof Error ? error.message : 'Lỗi không xác định' })
      }
    }

    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId,
      action: 'group_tour.imported',
      entityType: 'group_tour',
      entityId: null,
      requestId,
      source: 'admin-ui',
      reason: `created ${summary.created.length}, updated ${summary.updated.length}, skipped ${summary.skipped.length}`,
    })
    return summary
  }

  /** Dates a person approved from the supplier's table: merged in, all other dates stay. */
  async mergeApprovedDates(actor: ActorContext, id: string, incoming: GroupTourDeparture[], requestId: string) {
    requirePermission(actor, 'group_tour.manage')
    const tour = await this.loadForGroup(actor, id)
    await this.repository.replaceDepartures(id, mergeDepartures(tour.departures, incoming))
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: tour.websiteId,
      action: 'group_tour.departures_approved',
      entityType: 'group_tour',
      entityId: id,
      requestId,
      source: 'admin-ui',
      reason: incoming.map((d) => `${d.departureDate} ${d.status === 'CANCELLED' ? 'CANCELLED' : (d.priceAdult ?? '-')}`).join(', ').slice(0, 1000),
    })
  }

  /** CSV of dates: merged into the tour named by code or slug. */
  async importDepartures(actor: ActorContext, websiteId: string, rows: CsvDepartureRow[], requestId: string): Promise<ImportSummary> {
    requirePermission(actor, 'group_tour.manage')
    await this.checkWebsiteAccess(actor, websiteId)
    const canPublish = hasPermission(actor, 'group_tour.publish')
    const summary: ImportSummary = { created: [], updated: [], skipped: [] }
    const tours = await this.repository.listAll(websiteId)
    const groups = new Map<string, CsvDepartureRow[]>()
    for (const row of rows) groups.set(row.tour.toLowerCase(), [...(groups.get(row.tour.toLowerCase()) ?? []), row])

    for (const [key, group] of groups) {
      const tour = tours.find((t) => t.code?.toLowerCase() === key || t.slug.toLowerCase() === key)
      if (!tour) {
        summary.skipped.push({ name: group[0].tour, reason: 'Không tìm thấy tour có mã hoặc slug này' })
        continue
      }
      if (tour.status === 'PUBLISHED' && !canPublish) {
        summary.skipped.push({ name: tour.name, reason: 'Tour đang hiển thị, cần quyền đăng (group_tour.publish)' })
        continue
      }
      try {
        await this.repository.replaceDepartures(tour.id, mergeDepartures(tour.departures, group.map((g) => g.departure)))
        summary.updated.push({ name: `${tour.name} (${group.length} ngày)`, id: tour.id })
      } catch (error) {
        summary.skipped.push({ name: tour.name, reason: error instanceof Error ? error.message : 'Lỗi không xác định' })
      }
    }

    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId,
      action: 'group_tour.departures_imported',
      entityType: 'group_tour',
      entityId: null,
      requestId,
      source: 'admin-ui',
      reason: `rows ${rows.length}, tours ${summary.updated.length}, skipped ${summary.skipped.length}`,
    })
    return summary
  }
}

const PANEL_KEYS = ['compareSkip', 'recommendedReason'] as const

function dropKey(spec: TourSpec | undefined, key: keyof TourSpec): TourSpec {
  const next = { ...(spec ?? {}) }
  delete next[key]
  return next
}

/** The spec card from the form, with the group panel's keys taken from what is saved. */
export function withPanelKeys(fromForm: TourSpec | undefined, saved: TourSpec | undefined): TourSpec | undefined {
  const next: TourSpec = { ...(fromForm ?? {}) }
  for (const key of PANEL_KEYS) delete next[key]
  for (const key of PANEL_KEYS) if (saved?.[key] !== undefined) (next as Record<string, unknown>)[key] = saved[key]
  return Object.keys(next).length || fromForm ? next : undefined
}

