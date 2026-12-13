import { AppError } from '@/shared/errors/app-error'
import { requirePermission, requireWebsiteAccess, type ActorContext } from '@/shared/auth/guards'
import type { AuditLogger } from '@/modules/audit/domain/types'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import type { PaginationQuery } from '@/shared/validation/pagination'
import type { MediaRepository } from '@/modules/media/infrastructure/media.repository'
import type { MediaUsage, MediaUsageFinder } from '@/modules/media/application/media-usage'
import type { MediaAssetCreateInput, MediaAssetUpdateInput, MediaFolderCreateInput } from '@/modules/media/schemas/media.schema'

/** Most photos one trash/usage call handles: one page of the Library. */
export const MEDIA_BULK_LIMIT = 48

export type TrashOutcome = 'trashed' | 'already_trashed' | 'in_use' | 'not_found'
export type TrashResult = { id: string; filename: string | null; outcome: TrashOutcome; usages: MediaUsage[] }
export type RestoreOutcome = 'restored' | 'already_live' | 'not_found'

function uniqueIds(ids: string[]): string[] {
  const unique = [...new Set(ids.filter(Boolean))]
  if (!unique.length) throw AppError.validation('Chưa chọn ảnh nào.')
  if (unique.length > MEDIA_BULK_LIMIT) throw AppError.validation(`Mỗi lần chỉ xử lý tối đa ${MEDIA_BULK_LIMIT} ảnh.`)
  return unique
}

export class MediaService {
  constructor(
    private readonly repository: MediaRepository,
    private readonly client: SupabaseClientLike,
    private readonly auditLogger: AuditLogger,
    /**
     * Finds where photos are used. Without it the service refuses to trash
     * anything (fail closed) rather than risk breaking a photo on the website.
     */
    private readonly usageFinder?: MediaUsageFinder,
  ) {}

  private requireUsageFinder(): MediaUsageFinder {
    if (!this.usageFinder) throw new AppError('INTERNAL_ERROR', 'Chưa cấu hình kiểm tra nơi dùng ảnh.')
    return this.usageFinder
  }

  private async checkWebsiteAccessIfScoped(actor: ActorContext, websiteId: string | undefined) {
    if (!websiteId) return // brand-wide asset — org membership already covers it
    const organizationId = await resolveWebsiteOrganizationId(this.client, websiteId)
    requireWebsiteAccess(actor, { id: websiteId, organizationId })
  }

  async listFolders(actor: ActorContext, websiteId?: string) {
    requirePermission(actor, 'media.asset.read')
    return this.repository.listFolders(websiteId)
  }

  async createFolder(actor: ActorContext, input: MediaFolderCreateInput, requestId: string) {
    requirePermission(actor, 'media.asset.upload')
    await this.checkWebsiteAccessIfScoped(actor, input.websiteId)
    const folder = await this.repository.createFolder(input, actor.userId)
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: input.websiteId,
      action: 'media_folder.created',
      entityType: 'media_folder',
      entityId: folder.id,
      requestId,
    })
    return folder
  }

  async listAssets(actor: ActorContext, websiteId: string | undefined, query: PaginationQuery, folderId?: string | null) {
    requirePermission(actor, 'media.asset.read')
    return this.repository.listAssets(websiteId, query, folderId)
  }

  /** Thùng rác: soft-deleted photos, most recently deleted first. */
  async listTrashedAssets(actor: ActorContext, websiteId: string | undefined, query: PaginationQuery) {
    requirePermission(actor, 'media.asset.read')
    return this.repository.listAssets(websiteId, query, undefined, { trashed: true })
  }

  async countTrashedAssets(actor: ActorContext, websiteId: string | undefined) {
    requirePermission(actor, 'media.asset.read')
    return this.repository.countTrashedAssets(websiteId)
  }

  /** Where each photo is used on the website (empty list = not used). */
  async getUsages(actor: ActorContext, ids: string[]): Promise<Record<string, MediaUsage[]>> {
    requirePermission(actor, 'media.asset.read')
    const assets = await this.repository.findAssetsByIdsIncludingTrashed(uniqueIds(ids))
    const usages = await this.requireUsageFinder()(assets.map((a) => ({ id: a.id, storagePath: a.storagePath })))
    return Object.fromEntries(assets.map((a) => [a.id, usages.get(a.id) ?? []]))
  }

  /**
   * Moves photos to the trash (sets deleted_at; the file stays in Storage).
   * A photo still used anywhere on the website is refused and returned with
   * the list of places, checked here on the server right before the write.
   * Idempotent: a photo already in the trash is reported, not an error.
   */
  async trashAssets(actor: ActorContext, ids: string[], requestId: string): Promise<TrashResult[]> {
    requirePermission(actor, 'media.asset.upload')
    const wanted = uniqueIds(ids)
    const finder = this.requireUsageFinder()
    const assets = await this.repository.findAssetsByIdsIncludingTrashed(wanted)
    const byId = new Map(assets.map((a) => [a.id, a]))
    for (const asset of assets) await this.checkWebsiteAccessIfScoped(actor, asset.websiteId ?? undefined)
    const live = assets.filter((a) => !a.deletedAt)
    const usages = await finder(live.map((a) => ({ id: a.id, storagePath: a.storagePath })))

    const results: TrashResult[] = []
    for (const id of wanted) {
      const asset = byId.get(id)
      if (!asset) {
        results.push({ id, filename: null, outcome: 'not_found', usages: [] })
        continue
      }
      if (asset.deletedAt) {
        results.push({ id, filename: asset.originalFilename, outcome: 'already_trashed', usages: [] })
        continue
      }
      const used = usages.get(id) ?? []
      if (used.length) {
        results.push({ id, filename: asset.originalFilename, outcome: 'in_use', usages: used })
        await this.auditLogger({
          actorUserId: actor.userId,
          organizationId: actor.organizationId,
          websiteId: asset.websiteId,
          action: 'media_asset.trashed',
          entityType: 'media_asset',
          entityId: id,
          requestId,
          success: false,
          reason: `in_use:${used.length}`,
        })
        continue
      }
      const changed = await this.repository.trashAsset(id)
      results.push({ id, filename: asset.originalFilename, outcome: changed ? 'trashed' : 'already_trashed', usages: [] })
      if (changed) {
        await this.auditLogger({
          actorUserId: actor.userId,
          organizationId: actor.organizationId,
          websiteId: asset.websiteId,
          action: 'media_asset.trashed',
          entityType: 'media_asset',
          entityId: id,
          requestId,
        })
      }
    }
    return results
  }

  /** Takes a photo out of the trash. Idempotent like trashAssets. */
  async restoreAsset(actor: ActorContext, id: string, requestId: string): Promise<RestoreOutcome> {
    requirePermission(actor, 'media.asset.upload')
    const [asset] = await this.repository.findAssetsByIdsIncludingTrashed([id])
    if (!asset) return 'not_found'
    await this.checkWebsiteAccessIfScoped(actor, asset.websiteId ?? undefined)
    if (!asset.deletedAt) return 'already_live'
    const changed = await this.repository.restoreAsset(id)
    if (!changed) return 'already_live'
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: asset.websiteId,
      action: 'media_asset.restored',
      entityType: 'media_asset',
      entityId: id,
      requestId,
    })
    return 'restored'
  }

  async createAsset(actor: ActorContext, input: MediaAssetCreateInput, requestId: string) {
    requirePermission(actor, 'media.asset.upload')
    await this.checkWebsiteAccessIfScoped(actor, input.websiteId)
    const asset = await this.repository.createAsset(input, actor.userId)
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: input.websiteId,
      action: 'media_asset.created',
      entityType: 'media_asset',
      entityId: asset.id,
      requestId,
    })
    return asset
  }

  async getAsset(actor: ActorContext, id: string) {
    requirePermission(actor, 'media.asset.read')
    const asset = await this.repository.findAssetById(id)
    if (!asset) throw AppError.notFound('MediaAsset', id)
    return asset
  }

  async updateAsset(actor: ActorContext, id: string, input: MediaAssetUpdateInput, requestId: string) {
    requirePermission(actor, 'media.asset.upload')
    const existing = await this.repository.findAssetById(id)
    if (!existing) throw AppError.notFound('MediaAsset', id)
    await this.checkWebsiteAccessIfScoped(actor, existing.websiteId ?? undefined)
    const asset = await this.repository.updateAsset(id, input)
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: existing.websiteId,
      action: 'media_asset.updated',
      entityType: 'media_asset',
      entityId: id,
      requestId,
    })
    return asset
  }

  /**
   * DELETE /api/v1/media/assets/:id — same safe path as the Admin button:
   * moves to the trash, refuses a photo that is still used.
   */
  async deleteAsset(actor: ActorContext, id: string, requestId: string) {
    const [result] = await this.trashAssets(actor, [id], requestId)
    if (result.outcome === 'not_found') throw AppError.notFound('MediaAsset', id)
    if (result.outcome === 'in_use') {
      throw AppError.conflict('Ảnh đang được dùng trên website, hãy thay ảnh ở các nơi này trước.', { usages: result.usages })
    }
  }
}
