import { AppError } from '@/shared/errors/app-error'
import { hasPermission, requirePermission, requireWebsiteAccess, type ActorContext } from '@/shared/auth/guards'
import type { AuditLogger } from '@/modules/audit/domain/types'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import type { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import { groupTourInputSchema, type GroupTourInput, type GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'
import { mergeDepartures, type CsvDepartureRow, type ImportFile } from '@/lib/group-tours/import-format'
import { slugify } from '@/lib/group-tours/slugify'

const PUBLISH_DENIED =
  'Bạn chưa có quyền đăng hoặc sửa tour đang hiển thị (group_tour.publish). Hãy lưu nháp và nhờ quản lý duyệt.'

export type ImportSummary = {
  created: { name: string; id: string }[]
  updated: { name: string; id: string }[]
  skipped: { name: string; reason: string }[]
}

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

    const touchesLive = input.status === 'PUBLISHED' || existing?.status === 'PUBLISHED'
    if (touchesLive && !hasPermission(actor, 'group_tour.publish')) throw AppError.forbidden(PUBLISH_DENIED)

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
