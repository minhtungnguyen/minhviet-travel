import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ permissions: [] as string[], r2: true, stored: [] as string[], deleted: [] as string[], create: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidateTag: () => undefined, updateTag: () => undefined, unstable_cache: (f: unknown) => f }))
vi.mock('@/shared/auth/session', () => ({ resolveActor: async () => ({ userId: 'u', organizationId: 'o', permissions: new Set(h.permissions), roles: [], isSuperAdmin: false }) }))
vi.mock('@/shared/auth/guards', async () => {
  const { AppError } = await import('@/shared/errors/app-error')
  return {
    requirePermission: (a: { permissions: Set<string> }, p: string) => {
      if (!a.permissions.has(p)) throw AppError.forbidden()
    },
  }
})
vi.mock('@/shared/supabase/server-client', () => ({ getServerSupabaseClient: async () => ({}) }))
vi.mock('@/modules/audit/application/audit.service', () => ({ recordAuditLog: async () => undefined }))
vi.mock('@/modules/media/infrastructure/media.repository', () => ({ SupabaseMediaRepository: class {} }))
vi.mock('@/modules/media/application/media.service', () => ({ MediaService: class { createAsset = h.create } }))
vi.mock('@/lib/media/media-store', () => ({
  storesOnR2: () => h.r2,
  publicMediaUrl: (p: string) => `/kho-anh/${p}`,
  storePublicFile: async (p: string) => void h.stored.push(p),
  deletePublicFile: async (p: string) => void h.deleted.push(p),
}))

import { POST } from './route'

const send = (query = 'filename=%E1%BA%A2nh%20%C4%91o%C3%A0n.JPG&width=10&height=5', body = 'abc') =>
  POST(new NextRequest(`https://x.test/api/v1/media/upload?${query}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body }))

beforeEach(() => {
  h.permissions = ['media.asset.upload']
  h.r2 = true
  h.stored.length = h.deleted.length = 0
  h.create.mockReset().mockResolvedValue({ id: 'm1' })
})

describe('POST /api/v1/media/upload', () => {
  it('stores the file under a safe new name and lists it in the Library', async () => {
    const { data } = await (await send()).json()
    expect(h.stored[0]).toMatch(/^[0-9a-f-]{36}-anh-doan\.jpg$/)
    expect(data).toEqual({ id: 'm1', url: `/kho-anh/${h.stored[0]}` })
    expect(h.create.mock.calls[0][1]).toMatchObject({ originalFilename: 'Ảnh đoàn.JPG', storagePath: h.stored[0], visibility: 'PUBLIC', mimeType: 'image/jpeg', fileSizeBytes: 3, width: 10, height: 5 })
  })

  it('stores nothing without the permission, when switched off, or for an empty file', async () => {
    h.permissions = []
    expect((await send()).status).toBe(403)
    h.permissions = ['media.asset.upload']
    expect((await send(undefined, '')).status).toBe(400)
    h.r2 = false
    expect((await send()).status).toBe(409)
    expect(h.stored).toEqual([])
  })

  it('removes the file again when the Library refuses it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    h.create.mockRejectedValue(new Error('db'))
    expect((await send()).status).toBe(500)
    expect(h.deleted).toEqual(h.stored)
  })
})
