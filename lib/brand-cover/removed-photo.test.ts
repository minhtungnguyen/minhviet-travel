import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/cms/page-content', () => ({ CMS_PAGE_LOCALE: 'vi', cmsWebsiteId: () => 'site' }))

import { findRemovedPhoto } from '@/lib/brand-cover/removed-photo'
import { photoKey } from '@/lib/brand-cover/cover'

const photo = (name: string, credit?: string) => ({ src: `/images/${name}.webp`, alt: name, place: name, ...(credit ? { credit } : {}) })
const version = (n: number, published: boolean, config: unknown) => ({ version_number: n, published_at: published ? '2026-12-28T04:00:00Z' : null, cms_sections: [{ section_key: 'photos', cms_blocks: [{ config }] }] })

function fakeDb(versions: unknown[] | null) {
  const query: Record<string, unknown> = {}
  for (const step of ['from', 'select', 'eq', 'is']) query[step] = () => query
  query.maybeSingle = async () => ({ data: versions ? { cms_page_versions: versions } : null, error: null })
  return query as unknown as SupabaseClient
}

describe('photo taken out of the Kho ảnh bìa', () => {
  const versions = [version(1, true, [photo('vung-tau', 'Cũ')]), version(2, true, [photo('vung-tau', 'Mới')]), version(3, true, [photo('lan-ha')]), version(4, false, [photo('nhap')])]

  it('is found in the newest earlier published version that had it, with its credit', async () => {
    expect(await findRemovedPhoto(fakeDb(versions), photoKey('/images/vung-tau.webp'))).toMatchObject({ src: '/images/vung-tau.webp', credit: 'Mới' })
  })

  it('ignores drafts, unknown keys and a missing page', async () => {
    expect(await findRemovedPhoto(fakeDb(versions), photoKey('/images/nhap.webp'))).toBeNull()
    expect(await findRemovedPhoto(fakeDb(versions), '0123456789')).toBeNull()
    expect(await findRemovedPhoto(fakeDb(null), '0123456789')).toBeNull()
    expect(await findRemovedPhoto(fakeDb([version(1, true, 'hỏng')]), '0123456789')).toBeNull()
  })
})
