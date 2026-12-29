import { describe, expect, it, vi } from 'vitest'
import { coverPath } from '@/lib/brand-cover/cover'
import { publicMediaUrl } from '@/lib/media/media-store'
import { EMPTY_USAGE_SOURCES, bodyMediaIds, loadMediaUsageSources, matchMediaUsages, textReferencesPath, type MediaUsageSources } from './media-usage'

vi.mock('server-only', () => ({}))

const A = { id: '11111111-1111-4111-8111-111111111111', storagePath: 'uploads/2026/ha long bay.jpg' }
const B = { id: '22222222-2222-4222-8222-222222222222', storagePath: 'uploads/2026/b.webp' }
const BASE = 'https://x.supabase.co/storage/v1/object/public/media-public/'

const sources = (patch: Partial<MediaUsageSources>): MediaUsageSources => ({ ...EMPTY_USAGE_SOURCES, ...patch })
const article = (patch: Partial<MediaUsageSources['articles'][number]>) => ({
  id: 'art-1',
  title: 'Cẩm nang vé máy bay',
  status: 'PUBLISHED',
  primary_category_id: 'cat-news',
  featured_media_id: null,
  cover_image_path: null,
  body: [],
  ...patch,
})

describe('textReferencesPath', () => {
  it('matches raw and URL-encoded storage paths inside a public URL', () => {
    expect(textReferencesPath(`${BASE}uploads/2026/ha%20long%20bay.jpg`, A.storagePath)).toBe(true)
    expect(textReferencesPath(`${BASE}uploads/2026/ha long bay.jpg`, A.storagePath)).toBe(true)
  })
  it('does not match another file or empty text', () => {
    expect(textReferencesPath(`${BASE}uploads/2026/b.webp`, A.storagePath)).toBe(false)
    expect(textReferencesPath(null, A.storagePath)).toBe(false)
    expect(textReferencesPath('/images/b.webp', B.storagePath)).toBe(false)
  })
})

describe('bodyMediaIds', () => {
  it('collects mediaId from image and nested gallery blocks', () => {
    const body = [{ type: 'image', mediaId: A.id }, { type: 'gallery', images: [{ mediaId: B.id }, { url: 'x' }] }, { type: 'paragraph', text: 'hi' }]
    expect([...bodyMediaIds(body)].sort()).toEqual([A.id, B.id].sort())
  })
  it('handles null and non-array bodies', () => {
    expect(bodyMediaIds(null).size).toBe(0)
    expect(bodyMediaIds('text').size).toBe(0)
  })
})

describe('matchMediaUsages', () => {
  it('reports an unused photo with an empty list', () => {
    const result = matchMediaUsages([A], sources({}))
    expect(result.get(A.id)).toEqual([])
  })

  it('finds article cover and body photos, drafts included, with the edit link', () => {
    const result = matchMediaUsages(
      [A, B],
      sources({
        articles: [article({ featured_media_id: A.id }), article({ id: 'art-2', title: 'Nháp', status: 'DRAFT', body: [{ type: 'image', mediaId: B.id }] })],
      }),
    )
    expect(result.get(A.id)).toEqual([{ kind: 'article', label: 'Cẩm nang vé máy bay', detail: 'Ảnh bìa · Đã đăng', href: '/admin/tin-tuc/art-1' }])
    expect(result.get(B.id)?.[0]).toMatchObject({ kind: 'article', detail: 'Ảnh trong bài · Bản nháp', href: '/admin/tin-tuc/art-2' })
  })

  it('links deals to the Ưu đãi editor', () => {
    const result = matchMediaUsages([A], sources({ dealCategoryIds: ['cat-deal'], articles: [article({ primary_category_id: 'cat-deal', featured_media_id: A.id })] }))
    expect(result.get(A.id)?.[0]).toMatchObject({ kind: 'deal', href: '/admin/uu-dai/art-1' })
  })

  it('finds partner logos and the header photos of the Ưu đãi page', () => {
    const result = matchMediaUsages(
      [A, B],
      sources({
        dealCategoryIds: ['cat-deal'],
        dealLandings: [{ id: 'cat-deal', landing: { heroImages: ['/images/x.jpg', `${BASE}${B.storagePath}`] } }],
        articles: [article({ primary_category_id: 'cat-deal', deal: { partner: { logo: `${BASE}uploads/2026/ha%20long%20bay.jpg` } } })],
      }),
    )
    expect(result.get(A.id)).toEqual([{ kind: 'deal', label: 'Cẩm nang vé máy bay', detail: 'Logo đối tác · Đã đăng', href: '/admin/uu-dai/art-1' }])
    expect(result.get(B.id)).toEqual([{ kind: 'deal', label: 'Trang Ưu đãi', detail: 'Ảnh đầu trang Ưu đãi', href: '/admin/uu-dai' }])
  })

  it('finds a photo pasted by URL into an article body', () => {
    const result = matchMediaUsages([B], sources({ articles: [article({ body: [{ type: 'image', url: `${BASE}${B.storagePath}` }] })] }))
    expect(result.get(B.id)?.[0].detail).toBe('Ảnh trong bài · Đã đăng')
  })

  it('finds banners, Share Kit posts, showroom covers, SEO and other id columns', () => {
    const result = matchMediaUsages(
      [A, B],
      sources({
        banners: [{ id: 'bn-1', name: 'Tết', image_desktop: `${BASE}${B.storagePath}`, image_mobile: `${BASE}uploads/2026/ha%20long%20bay.jpg` }],
        shareKit: [{ id: 'sk-1', content_title: 'Bài FB', image_url: `${BASE}${B.storagePath}` }],
        showroomAreas: [{ id: 'ar-1', name: 'Hạ Long', kind: 'CRUISE', cover_image: `${BASE}${A.storagePath}` }],
        seo: [{ entity_type: 'content_article', entity_id: 'art-9', og_image_media_id: A.id, featured_image_media_id: null }],
        authors: [{ id: 'au-1', display_name: 'Minh', avatar_media_id: B.id }],
        otherIdRefs: [{ mediaId: A.id, label: 'Logo thương hiệu MV' }],
      }),
    )
    expect(result.get(A.id)?.map((u) => u.kind).sort()).toEqual(['banner', 'other', 'seo', 'showroom_area'])
    expect(result.get(B.id)?.map((u) => u.kind).sort()).toEqual(['author', 'banner', 'share_kit'])
    expect(result.get(A.id)?.find((u) => u.kind === 'banner')).toMatchObject({ detail: 'Banner quảng cáo · Ảnh điện thoại', href: '/admin/banner/bn-1' })
  })

  it('finds tour ghép gallery photos (cover and others), so they cannot be trashed while in use', () => {
    const result = matchMediaUsages(
      [A, B],
      sources({ groupTours: [{ id: 'gt-1', name: 'Hồng Kông 4N3Đ', gallery: [{ src: `${BASE}${B.storagePath}`, alt: 'Bìa' }, { src: `${BASE}${A.storagePath}`, alt: 'Ảnh 2' }] }] }),
    )
    expect(result.get(B.id)?.[0]).toMatchObject({ kind: 'group_tour', detail: 'Ảnh bìa tour ghép', href: '/admin/tour-ghep/gt-1' })
    expect(result.get(A.id)?.[0].detail).toBe('Ảnh thứ 2 của tour ghép')
  })

  it('a photo sent for an article through Telegram is in use while its drawn cover is', () => {
    const id = '1b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
    expect(textReferencesPath(`/anh-bia/${id}/0123456789.jpg`, `tin-bai/${id}/0123456789.webp`)).toBe(true)
    expect(textReferencesPath(`/anh-bia/${id}/ban-tin.jpg`, `tin-bai/${id}/0123456789.webp`)).toBe(false)
  })

  it('a photo drawn on a brand cover is in use, also after it left the Kho ảnh bìa', () => {
    const cover = coverPath('1b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b', { src: publicMediaUrl(A.storagePath), alt: '', place: '' })
    const result = matchMediaUsages([A, B], sources({ articles: [article({ cover_image_path: cover })] }))
    expect(result.get(A.id)).toMatchObject([{ kind: 'article' }])
    expect(result.get(B.id)).toEqual([])
  })

  it('keeps the photos of an item in the shared trash, and says so', () => {
    const deleted_at = '2026-12-28T00:00:00Z'
    const result = matchMediaUsages(
      [A, B],
      sources({
        articles: [article({ featured_media_id: A.id, deleted_at })],
        groupTours: [{ id: 'gt-1', name: 'Hồng Kông 4N3Đ', gallery: [], passport_sample: { src: `${BASE}${B.storagePath}` }, deleted_at }],
      }),
    )
    expect(result.get(A.id)).toEqual([{ kind: 'article', label: 'Cẩm nang vé máy bay', detail: 'Ảnh bìa · Đang trong Thùng rác', href: '/admin/thung-rac' }])
    expect(result.get(B.id)?.[0]).toMatchObject({ kind: 'group_tour', href: '/admin/thung-rac' })
  })
})

describe('loadMediaUsageSources', () => {
  type Rows = Record<string, unknown[]>
  /** Answers every query with the rows of its table, 1000 at a time like Supabase. */
  const fakeDb = (tables: Rows, failing?: string) => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {}
      for (const step of ['select', 'ilike', 'or', 'in', 'not', 'order']) q[step] = () => q
      q.range = async (from: number, to: number) =>
        table === failing ? { data: null, error: { message: 'boom' } } : { data: (tables[table] ?? []).slice(from, Math.min(to + 1, from + 1000)), error: null }
      return q
    },
  })
  const usages = async (tables: Rows) => matchMediaUsages([A, B], await loadMediaUsageSources(fakeDb(tables), [A, B], 'uu-dai'))
  const url = `${BASE}${B.storagePath}`
  const block = (status: string, is_current: boolean) => ({ config: { hero: url }, cms_sections: { cms_page_versions: { status, is_current, title: 'Về chúng tôi', cms_pages: { deleted_at: null } } } })

  it.each([
    ['showroom', { showroom_items: [{ id: 's1', name: 'Tàu A', kind: 'CRUISE', gallery: [{ src: url }], deleted_at: null }] }, '/admin/showroom/s1'],
    ['combo', { combos: [{ id: 'c1', name: 'Phú Quốc', gallery: [{ src: url }], deleted_at: null }] }, '/admin/combo/c1'],
    ['partner', { partners: [{ id: 'p1', name: 'Hãng A', logo_url: url, deleted_at: null }] }, '/admin/doi-tac/p1'],
    ['partner', { partners: [{ id: 'p1', name: 'Hãng A', logo_url: url, deleted_at: '2026-12-28T00:00:00Z' }] }, '/admin/thung-rac'],
    ['page_content', { cms_blocks: [block('PUBLISHED', true)] }, '/admin/noi-dung'],
    ['page_content', { cms_blocks: [block('DRAFT', false)] }, '/admin/noi-dung'],
    ['visa', { visa_catalog_entries: [{ name: 'Nhật Bản', image_src: url }] }, '/admin/cms/visa'],
    ['setting', { setting_values: [{ value: url }] }, '/admin/settings'],
  ])('finds a photo used by %s', async (kind, tables, href) => {
    const result = await usages(tables)
    expect(result.get(B.id)).toHaveLength(1)
    expect(result.get(B.id)?.[0]).toMatchObject({ kind, href })
    expect(result.get(A.id)).toEqual([])
  })

  it('ignores old versions of a page, which nobody can edit', async () => {
    expect((await usages({ cms_blocks: [block('PUBLISHED', false)] })).get(B.id)).toEqual([])
  })

  it('reads past the 1000 rows Supabase returns at once', async () => {
    const partners = Array.from({ length: 1500 }, (_, i) => ({ id: `p${i}`, name: `Đối tác ${i}`, logo_url: i === 1400 ? url : null, deleted_at: null }))
    expect((await usages({ partners })).get(B.id)?.[0]).toMatchObject({ label: 'Đối tác 1400' })
  })

  it('stops when one source cannot be read', async () => {
    await expect(loadMediaUsageSources(fakeDb({}, 'combos'), [A], 'uu-dai')).rejects.toThrow(/combo/)
  })
})
