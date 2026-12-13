import { describe, expect, it, vi } from 'vitest'
import { MediaService, MEDIA_BULK_LIMIT } from './media.service'
import type { MediaRepository } from '@/modules/media/infrastructure/media.repository'
import type { MediaAsset } from '@/modules/media/domain/types'
import type { ActorContext } from '@/shared/auth/guards'
import type { MediaUsage, MediaUsageFinder } from './media-usage'
import type { SupabaseClientLike } from '@/shared/supabase/types'

const actor = (permissions: string[]): ActorContext => ({
  userId: 'user-1',
  organizationId: 'org-1',
  roles: ['CONTENT_EDITOR'],
  permissions: new Set(permissions),
  websiteIds: [],
  accountStatus: 'ACTIVE',
})
const editor = actor(['media.asset.read', 'media.asset.upload'])
const reader = actor(['media.asset.read'])

const asset = (id: string, deletedAt: string | null = null): MediaAsset => ({
  id,
  folderId: null,
  websiteId: null,
  originalFilename: `${id}.jpg`,
  storagePath: `uploads/${id}.jpg`,
  visibility: 'PUBLIC',
  mimeType: 'image/jpeg',
  fileSizeBytes: 1000,
  width: 10,
  height: 10,
  durationSeconds: null,
  altText: null,
  caption: null,
  credit: null,
  copyrightInfo: null,
  source: null,
  licenseStatus: null,
  deletedAt,
})

const USED: MediaUsage = { kind: 'article', label: 'Bài A', detail: 'Ảnh bìa · Đã đăng', href: '/admin/tin-tuc/a' }

function setup(rows: MediaAsset[], usedIds: string[] = []) {
  const store = new Map(rows.map((r) => [r.id, { ...r }]))
  const repository = {
    findAssetsByIdsIncludingTrashed: vi.fn(async (ids: string[]) => ids.flatMap((id) => (store.has(id) ? [{ ...store.get(id)! }] : []))),
    trashAsset: vi.fn(async (id: string) => {
      const row = store.get(id)
      if (!row || row.deletedAt) return false
      row.deletedAt = '2026-12-13T16:00:00Z'
      return true
    }),
    restoreAsset: vi.fn(async (id: string) => {
      const row = store.get(id)
      if (!row || !row.deletedAt) return false
      row.deletedAt = null
      return true
    }),
  } as unknown as MediaRepository
  const audit = vi.fn(async () => {})
  const finder: MediaUsageFinder = vi.fn(async (assets: { id: string }[]) => new Map<string, MediaUsage[]>(assets.map((a) => [a.id, usedIds.includes(a.id) ? [USED] : []])))
  const service = new MediaService(repository, {} as SupabaseClientLike, audit, finder)
  return { service, repository, audit, finder, store }
}

describe('MediaService.trashAssets', () => {
  it('moves an unused photo to the trash and audits it', async () => {
    const { service, audit, store } = setup([asset('a')])
    const [result] = await service.trashAssets(editor, ['a'], 'req')
    expect(result.outcome).toBe('trashed')
    expect(store.get('a')?.deletedAt).not.toBeNull()
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'media_asset.trashed', entityId: 'a' }))
  })

  it('refuses a photo in use, lists the places and audits the refusal', async () => {
    const { service, repository, audit } = setup([asset('a')], ['a'])
    const [result] = await service.trashAssets(editor, ['a'], 'req')
    expect(result).toMatchObject({ outcome: 'in_use', usages: [USED] })
    expect(repository.trashAsset).not.toHaveBeenCalled()
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ success: false, reason: 'in_use:1' }))
  })

  it('is idempotent: a second call reports already_trashed and writes nothing', async () => {
    const { service, repository, audit } = setup([asset('a')])
    await service.trashAssets(editor, ['a'], 'req')
    const [again] = await service.trashAssets(editor, ['a'], 'req')
    expect(again.outcome).toBe('already_trashed')
    expect(repository.trashAsset).toHaveBeenCalledTimes(1)
    expect(audit).toHaveBeenCalledTimes(1)
  })

  it('handles a mixed batch: trashes free ones, keeps used ones, reports missing ids', async () => {
    const { service } = setup([asset('a'), asset('b'), asset('c', '2026-12-01T00:00:00Z')], ['b'])
    const results = await service.trashAssets(editor, ['a', 'b', 'c', 'zzz', 'a'], 'req')
    expect(results.map((r) => [r.id, r.outcome])).toEqual([
      ['a', 'trashed'],
      ['b', 'in_use'],
      ['c', 'already_trashed'],
      ['zzz', 'not_found'],
    ])
  })

  it('needs media.asset.upload', async () => {
    const { service, repository } = setup([asset('a')])
    await expect(service.trashAssets(reader, ['a'], 'req')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(repository.trashAsset).not.toHaveBeenCalled()
  })

  it('caps a batch at one page', async () => {
    const { service } = setup([])
    const ids = Array.from({ length: MEDIA_BULK_LIMIT + 1 }, (_, i) => `id-${i}`)
    await expect(service.trashAssets(editor, ids, 'req')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('fails closed when no usage check is configured', async () => {
    const service = new MediaService(setup([asset('a')]).repository, {} as SupabaseClientLike, vi.fn(async () => {}))
    await expect(service.trashAssets(editor, ['a'], 'req')).rejects.toMatchObject({ code: 'INTERNAL_ERROR' })
  })

  it('fails closed when the usage check errors', async () => {
    const { repository } = setup([asset('a')])
    const service = new MediaService(repository, {} as SupabaseClientLike, vi.fn(async () => {}), async () => {
      throw new Error('db down')
    })
    await expect(service.trashAssets(editor, ['a'], 'req')).rejects.toThrow('db down')
    expect(repository.trashAsset).not.toHaveBeenCalled()
  })
})

describe('MediaService.deleteAsset (API)', () => {
  it('throws CONFLICT for a photo in use and NOT_FOUND for a missing one', async () => {
    const { service } = setup([asset('a')], ['a'])
    await expect(service.deleteAsset(editor, 'a', 'req')).rejects.toMatchObject({ code: 'CONFLICT' })
    await expect(service.deleteAsset(editor, 'nope', 'req')).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})

describe('MediaService.restoreAsset', () => {
  it('restores a trashed photo once, then reports already_live', async () => {
    const { service, audit } = setup([asset('a', '2026-12-01T00:00:00Z')])
    expect(await service.restoreAsset(editor, 'a', 'req')).toBe('restored')
    expect(await service.restoreAsset(editor, 'a', 'req')).toBe('already_live')
    expect(audit).toHaveBeenCalledTimes(1)
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'media_asset.restored' }))
  })

  it('needs media.asset.upload', async () => {
    const { service } = setup([asset('a', '2026-12-01T00:00:00Z')])
    await expect(service.restoreAsset(reader, 'a', 'req')).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})
