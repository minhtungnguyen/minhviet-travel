import type { SupabaseClientLike } from '@/shared/supabase/types'
import { sanitizeMediaSearch } from '@/lib/media-library/pagination'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import type { PaginatedResult, PaginationQuery } from '@/shared/validation/pagination'
import type { MediaAsset, MediaFolder } from '@/modules/media/domain/types'
import type { MediaAssetCreateInput, MediaAssetUpdateInput, MediaFolderCreateInput } from '@/modules/media/schemas/media.schema'

export interface MediaRepository {
  listFolders(websiteId?: string): Promise<MediaFolder[]>
  createFolder(input: MediaFolderCreateInput, actorId: string): Promise<MediaFolder>

  /** `trashed: true` lists the Thùng rác (soft-deleted rows) instead of the live library. */
  listAssets(websiteId: string | undefined, query: PaginationQuery, folderId?: string | null, options?: { trashed?: boolean }): Promise<PaginatedResult<MediaAsset>>
  countTrashedAssets(websiteId: string | undefined): Promise<number>
  findAssetById(id: string): Promise<MediaAsset | null>
  /** Live and trashed rows alike, for trash/restore. */
  findAssetsByIdsIncludingTrashed(ids: string[]): Promise<MediaAsset[]>
  createAsset(input: MediaAssetCreateInput, actorId: string): Promise<MediaAsset>
  updateAsset(id: string, input: MediaAssetUpdateInput): Promise<MediaAsset>
  /** Sets deleted_at only if the row is live. Returns false when it was already in the trash. */
  trashAsset(id: string): Promise<boolean>
  /** Clears deleted_at only if the row is in the trash. Returns false when it was already live. */
  restoreAsset(id: string): Promise<boolean>
}

type FolderRow = { id: string; website_id: string | null; parent_folder_id: string | null; name: string }
const mapFolder = (r: FolderRow): MediaFolder => ({ id: r.id, websiteId: r.website_id, parentFolderId: r.parent_folder_id, name: r.name })

type AssetRow = {
  id: string
  folder_id: string | null
  website_id: string | null
  original_filename: string
  storage_path: string
  visibility: string
  mime_type: string
  file_size_bytes: number
  width: number | null
  height: number | null
  duration_seconds: number | null
  alt_text: string | null
  caption: string | null
  credit: string | null
  copyright_info: string | null
  source: string | null
  license_status: string | null
  deleted_at: string | null
}
const mapAsset = (r: AssetRow): MediaAsset => ({
  id: r.id,
  folderId: r.folder_id,
  websiteId: r.website_id,
  originalFilename: r.original_filename,
  storagePath: r.storage_path,
  visibility: r.visibility as MediaAsset['visibility'],
  mimeType: r.mime_type,
  fileSizeBytes: r.file_size_bytes,
  width: r.width,
  height: r.height,
  durationSeconds: r.duration_seconds,
  altText: r.alt_text,
  caption: r.caption,
  credit: r.credit,
  copyrightInfo: r.copyright_info,
  source: r.source,
  licenseStatus: r.license_status,
  deletedAt: r.deleted_at,
})

export class SupabaseMediaRepository implements MediaRepository {
  constructor(private readonly client: SupabaseClientLike) {}

  async listFolders(websiteId?: string): Promise<MediaFolder[]> {
    let builder = this.client.from('media_folders').select('*')
    builder = websiteId ? builder.eq('website_id', websiteId) : builder.is('website_id', null)
    const { data, error } = await builder.order('name')
    if (error) throw mapDatabaseError(error, 'MediaFolder')
    return (data ?? []).map(mapFolder)
  }

  async createFolder(input: MediaFolderCreateInput, actorId: string): Promise<MediaFolder> {
    const { data, error } = await this.client
      .from('media_folders')
      .insert({
        website_id: input.websiteId ?? null,
        parent_folder_id: input.parentFolderId ?? null,
        name: input.name,
        created_by: actorId,
      })
      .select('*')
      .single()
    if (error) throw mapDatabaseError(error, 'MediaFolder')
    return mapFolder(data)
  }

  async listAssets(
    websiteId: string | undefined,
    query: PaginationQuery,
    folderId?: string | null,
    options?: { trashed?: boolean },
  ): Promise<PaginatedResult<MediaAsset>> {
    const from = (query.page - 1) * query.pageSize
    let builder = this.client.from('media_assets').select('*', { count: 'exact' })
    builder = options?.trashed ? builder.not('deleted_at', 'is', null) : builder.is('deleted_at', null)
    builder = websiteId ? builder.eq('website_id', websiteId) : builder.is('website_id', null)
    if (folderId !== undefined) builder = folderId === null ? builder.is('folder_id', null) : builder.eq('folder_id', folderId)
    const term = sanitizeMediaSearch(query.search)
    if (term) builder = builder.or(`original_filename.ilike.%${term}%,alt_text.ilike.%${term}%`)
    // The trash shows the most recently deleted first.
    const sort = options?.trashed ? 'deleted_at' : (query.sort ?? 'created_at')
    builder = builder.order(sort, { ascending: options?.trashed ? false : query.order === 'asc' }).order('id', { ascending: true })
    const { data, error, count } = await builder.range(from, from + query.pageSize - 1)
    if (error) throw mapDatabaseError(error, 'MediaAsset')
    return { items: (data ?? []).map(mapAsset), page: query.page, pageSize: query.pageSize, total: count ?? 0 }
  }

  async countTrashedAssets(websiteId: string | undefined): Promise<number> {
    let builder = this.client.from('media_assets').select('id', { count: 'exact', head: true }).not('deleted_at', 'is', null)
    builder = websiteId ? builder.eq('website_id', websiteId) : builder.is('website_id', null)
    const { error, count } = await builder
    if (error) throw mapDatabaseError(error, 'MediaAsset')
    return count ?? 0
  }

  async findAssetsByIdsIncludingTrashed(ids: string[]): Promise<MediaAsset[]> {
    if (!ids.length) return []
    const { data, error } = await this.client.from('media_assets').select('*').in('id', ids)
    if (error) throw mapDatabaseError(error, 'MediaAsset')
    return (data ?? []).map(mapAsset)
  }

  async findAssetById(id: string): Promise<MediaAsset | null> {
    const { data, error } = await this.client.from('media_assets').select('*').eq('id', id).is('deleted_at', null).maybeSingle()
    if (error) throw mapDatabaseError(error, 'MediaAsset')
    return data ? mapAsset(data) : null
  }

  async createAsset(input: MediaAssetCreateInput, actorId: string): Promise<MediaAsset> {
    const { data, error } = await this.client
      .from('media_assets')
      .insert({
        folder_id: input.folderId ?? null,
        website_id: input.websiteId ?? null,
        original_filename: input.originalFilename,
        storage_path: input.storagePath,
        visibility: input.visibility,
        mime_type: input.mimeType,
        file_size_bytes: input.fileSizeBytes,
        width: input.width ?? null,
        height: input.height ?? null,
        duration_seconds: input.durationSeconds ?? null,
        alt_text: input.altText ?? null,
        caption: input.caption ?? null,
        credit: input.credit ?? null,
        copyright_info: input.copyrightInfo ?? null,
        source: input.source ?? null,
        license_status: input.licenseStatus ?? null,
        uploaded_by: actorId,
      })
      .select('*')
      .single()
    if (error) throw mapDatabaseError(error, 'MediaAsset')
    return mapAsset(data)
  }

  async updateAsset(id: string, input: MediaAssetUpdateInput): Promise<MediaAsset> {
    const { data, error } = await this.client
      .from('media_assets')
      .update({
        ...(input.folderId !== undefined && { folder_id: input.folderId }),
        ...(input.visibility !== undefined && { visibility: input.visibility }),
        ...(input.altText !== undefined && { alt_text: input.altText }),
        ...(input.caption !== undefined && { caption: input.caption }),
        ...(input.credit !== undefined && { credit: input.credit }),
        ...(input.copyrightInfo !== undefined && { copyright_info: input.copyrightInfo }),
        ...(input.source !== undefined && { source: input.source }),
        ...(input.licenseStatus !== undefined && { license_status: input.licenseStatus }),
      })
      .eq('id', id)
      .select('*')
      .single()
    if (error) throw mapDatabaseError(error, 'MediaAsset')
    return mapAsset(data)
  }

  // Conditional updates make both calls idempotent: a second click, or two
  // people at once, change nothing and are reported as "already done".
  async trashAsset(id: string): Promise<boolean> {
    const { data, error } = await this.client
      .from('media_assets')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)
      .is('deleted_at', null)
      .select('id')
    if (error) throw mapDatabaseError(error, 'MediaAsset')
    return (data ?? []).length > 0
  }

  async restoreAsset(id: string): Promise<boolean> {
    const { data, error } = await this.client
      .from('media_assets')
      .update({ deleted_at: null })
      .eq('id', id)
      .not('deleted_at', 'is', null)
      .select('id')
    if (error) throw mapDatabaseError(error, 'MediaAsset')
    return (data ?? []).length > 0
  }
}
