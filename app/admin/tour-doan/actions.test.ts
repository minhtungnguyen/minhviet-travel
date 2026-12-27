import { beforeEach, describe, expect, it, vi } from 'vitest'
import { programFingerprint } from '@/lib/custom-tour/program-ops'
import { sampleProgramsContentSchema, type SampleProgramsContent } from '@/lib/custom-tour/sample-programs-content'
import { sampleProgramsContentSeed } from '@/lib/custom-tour/sample-programs-seed'

const h = vi.hoisted(() => ({ content: null as unknown, permissions: new Set<string>(), saves: 0 }))

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }))
vi.mock('@/shared/auth/session', () => ({ resolveActor: async () => ({}), hasPermission: (_: unknown, p: string) => h.permissions.has(p) }))
vi.mock('@/lib/cms/page-content', () => ({ getCmsPageContent: async () => h.content, cmsWebsiteId: () => 'w', CMS_PAGE_LOCALE: 'vi' }))
vi.mock('@/app/admin/noi-dung/load', () => ({ loadEditorState: async () => ({ content: h.content }), getCmsContext: vi.fn() }))
vi.mock('@/app/admin/noi-dung/store', () => ({
  storePageDraft: async (_: unknown, __: string, next: unknown) => {
    h.saves++
    h.content = sampleProgramsContentSchema.parse(next)
    return { ok: true, sections: [], changedKeys: ['programs'] }
  },
}))

import { savePageDraftAction } from '@/app/admin/noi-dung/actions'
import { moveProgramAction, removeProgramAction, saveProgramAction, toggleProgramAction } from '@/app/admin/tour-doan/actions'

const seed = sampleProgramsContentSchema.parse(sampleProgramsContentSeed)
const now = () => h.content as SampleProgramsContent
const [a] = seed.programs

beforeEach(() => {
  h.content = structuredClone(seed)
  h.permissions = new Set(['cms.page.update'])
  h.saves = 0
})

describe('Tour đoàn thiết kế riêng: lưu từng chương trình', () => {
  it('saves a new programme at the end, hidden, with an address from its title', async () => {
    const result = await saveProgramAction(null, { ...a, title: 'Hội An mùa đèn lồng', show: false, slug: '' }, '')
    expect(result).toMatchObject({ ok: true, program: { slug: 'hoi-an-mua-den-long' } })
    expect(now().programs.at(-1)).toMatchObject({ slug: 'hoi-an-mua-den-long', show: false })
  })

  it('a second save from the same form works with the returned copy', async () => {
    const first = await saveProgramAction(a.slug, { ...a, title: '  Tên 1  ' }, programFingerprint(a))
    expect(first.program?.title).toBe('Tên 1')
    const second = await saveProgramAction(a.slug, { ...first.program!, title: 'Tên 2' }, programFingerprint(first.program!))
    expect(second.ok).toBe(true)
    expect(now().programs[0].title).toBe('Tên 2')
  })

  it('reports field errors without saving', async () => {
    const result = await saveProgramAction(a.slug, { ...a, title: '' }, programFingerprint(a))
    expect(result.ok === false && result.errors?.[0].path).toBe('title')
    expect(h.saves).toBe(0)
  })

  it('does nothing without cms.page.update', async () => {
    h.permissions = new Set(['cms.page.read'])
    const results = [
      await saveProgramAction(a.slug, a, programFingerprint(a)),
      await toggleProgramAction(a.slug, 'show', false),
      await moveProgramAction(a.slug, 1),
      await removeProgramAction(a.slug),
    ]
    expect(results.every((r) => !r.ok)).toBe(true)
    expect(h.saves).toBe(0)
  })

  it('an old Nội dung trang tab cannot undo programme edits', async () => {
    const oldTab = structuredClone(seed)
    await toggleProgramAction(a.slug, 'show', false)
    await savePageDraftAction('chuong-trinh-mau', { ...oldTab, listing: { ...oldTab.listing, allLabel: 'Hết' } })
    expect(now().programs[0].show).toBe(false)
    expect(now().listing.allLabel).toBe('Hết')
  })
})
