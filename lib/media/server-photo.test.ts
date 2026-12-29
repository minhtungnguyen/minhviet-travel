import { beforeEach, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ r2: false, r2Files: [] as string[], supabaseFiles: [] as string[] }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/media/media-store', () => ({ storesOnR2: () => h.r2, storePublicFile: async (p: string) => void h.r2Files.push(p) }))
vi.mock('@/shared/supabase/admin-client', () => ({
  getAdminSupabaseClient: () => ({ storage: { from: () => ({ upload: async (p: string) => (h.supabaseFiles.push(p), { error: null }) }) } }),
}))

import { storeLibraryPhoto } from '@/lib/media/server-photo'

const photo = { data: Buffer.from('x'), size: 1, width: 1, height: 1, type: 'image/webp' as const }
beforeEach(() => {
  h.r2Files.length = h.supabaseFiles.length = 0
})

it('a photo sent through Telegram goes to the same store as an Admin upload', async () => {
  h.r2 = false
  await storeLibraryPhoto('tin-bai/a/b.webp', photo)
  expect([h.r2Files, h.supabaseFiles]).toEqual([[], ['tin-bai/a/b.webp']])
  h.r2 = true
  await storeLibraryPhoto('tin-bai/a/c.webp', photo)
  expect([h.r2Files, h.supabaseFiles]).toEqual([['tin-bai/a/c.webp'], ['tin-bai/a/b.webp']])
})
