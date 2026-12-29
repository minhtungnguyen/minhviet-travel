import { beforeEach, describe, expect, it, vi } from 'vitest'
import { contentOf } from '@/lib/custom-tour/programs-store'
import { sampleProgramsSeed } from '@/lib/custom-tour/sample-programs-seed'

type Row = Record<string, unknown>
const h = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], permissions: new Set<string>(), expired: 0, error: null as unknown }))

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/shared/cache/public-data', () => ({ expirePublicData: () => void h.expired++ }))
vi.mock('@/shared/auth/session', () => ({ resolveActor: async () => ({ userId: 'u', organizationId: 'o' }), hasPermission: (_: unknown, p: string) => h.permissions.has(p) }))
vi.mock('@/modules/audit/application/audit.service', () => ({ recordAuditLog: vi.fn() }))
vi.mock('@/lib/cms/page-content', () => ({ cmsWebsiteId: () => 'w' }))
/** In-memory table with the filters the actions use; draft_version goes up as the database trigger does. */
vi.mock('@/shared/supabase/server-client', () => ({
  getServerSupabaseClient: async () => ({
    from: () => {
      const filters: ((r: Row) => boolean)[] = []
      let change: Row | null = null
      let added: Row | Row[] | null = null
      const done = () => {
        if (h.error) return { data: null, error: h.error }
        if (added) {
          for (const v of [added].flat()) h.rows.push({ id: `n${h.rows.length}`, draft_version: 1, is_visible: false, is_featured: false, content: null, deleted_at: null, ...v })
          return { data: [h.rows.at(-1)!], error: null }
        }
        const hit = h.rows.filter((r) => filters.every((f) => f(r)))
        if (change) for (const r of hit) Object.assign(r, change, 'draft' in change ? { draft_version: Number(r.draft_version) + 1 } : {})
        return { data: hit, error: null }
      }
      const one = async () => ({ ...done(), data: done().data?.[0] ?? null })
      const q: Record<string, unknown> = {
        select: () => q, order: () => q, range: () => q,
        eq: (c: string, v: unknown) => (filters.push((r) => c === 'website_id' || r[c] === v), q),
        is: (c: string, v: unknown) => (filters.push((r) => (r[c] ?? null) === v), q),
        update: (v: Row) => ((change = v), q),
        insert: (v: Row | Row[]) => ((added = v), q),
        maybeSingle: one,
        single: async () => { const r = done(); return { ...r, data: r.data?.[0] ?? null } },
        then: (ok: (v: unknown) => unknown) => Promise.resolve(done()).then(ok),
      }
      return q
    },
  }),
}))

import { loadBuiltInProgramsAction, moveProgramAction, publishProgramAction, removeProgramAction, saveProgramAction, setProgramVisibleAction } from '@/app/admin/tour-doan/actions'
import { customTourAdmin } from '@/app/admin/tour-doan/admin'

const [a, b] = sampleProgramsSeed
const EDIT = ['cms.page.read', 'cms.page.update']
const row = (id: string) => h.rows.find((r) => r.id === id)!

beforeEach(() => {
  h.rows = [a, b].map((p, i) => ({ id: `p${i}`, slug: p.slug, position: i + 1, is_visible: true, is_featured: false, content: contentOf(p), draft: contentOf(p), draft_version: 1, client_name: null, deleted_at: null }))
  h.permissions = new Set([...EDIT, 'cms.page.publish'])
  h.expired = 0
  h.error = null
})

describe('Tour đoàn thiết kế riêng: từng chương trình một', () => {
  it('a new programme is an unpublished draft at the end, address from its title, customer kept apart', async () => {
    const result = await saveProgramAction(null, { ...a, title: 'Hội An mùa đèn lồng', show: true }, 'Công ty X', 0)
    expect(result).toMatchObject({ ok: true, slug: 'hoi-an-mua-den-long' })
    const added = h.rows.at(-1)!
    expect(added).toMatchObject({ content: null, is_visible: false, position: 3, client_name: 'Công ty X' })
    expect(JSON.stringify(added.draft)).not.toContain('Công ty X')
    expect(h.expired).toBe(0)
  })

  it('saving leaves the website alone; publishing changes only that programme', async () => {
    const saved = await saveProgramAction('p0', { ...a, title: 'Tên mới', referencePrice: 2350000 }, '', 1)
    await saveProgramAction('p1', { ...b, title: 'Còn đang sửa' }, '', 1)
    expect((row('p0').content as Row).title).toBe(a.title)
    expect(await publishProgramAction('p0', saved.ok ? saved.version! : 0)).toMatchObject({ ok: true })
    expect(row('p0').content).toMatchObject({ title: 'Tên mới', referencePrice: 2350000 })
    expect((row('p1').content as Row).title).toBe(b.title)
    expect(h.expired).toBe(1)
  })

  it('refuses to overwrite or publish over a colleague', async () => {
    await saveProgramAction('p0', { ...a, title: 'Người khác sửa' }, '', 1)
    expect(await saveProgramAction('p0', { ...a, title: 'Bản cũ' }, '', 1)).toMatchObject({ ok: false })
    expect(await publishProgramAction('p0', 1)).toMatchObject({ ok: false })
    expect((row('p0').draft as Row).title).toBe('Người khác sửa')
  })

  it('reports field errors without saving', async () => {
    const result = await saveProgramAction('p0', { ...a, title: '', referencePrice: 50 }, '', 1)
    expect(result.ok === false && result.errors?.map((e) => e.path)).toEqual(['title', 'referencePrice'])
    expect(row('p0').draft_version).toBe(1)
  })

  it('hides, moves and soft-deletes', async () => {
    await setProgramVisibleAction('p0', false)
    expect(row('p0').is_visible).toBe(false)
    await moveProgramAction('p1', -1)
    expect([row('p0').position, row('p1').position]).toEqual([2, 1])
    await removeProgramAction('p1')
    expect(row('p1').deleted_at).toBeTruthy()
    expect(row('p1').is_visible).toBe(false)
  })

  it('checks rights first', async () => {
    h.permissions = new Set(EDIT)
    expect((await publishProgramAction('p0', 1)).ok).toBe(false)
    expect((await setProgramVisibleAction('p0', false)).ok).toBe(false)
    h.permissions = new Set(['cms.page.read'])
    expect((await saveProgramAction('p0', a, '', 1)).ok).toBe(false)
    expect((await removeProgramAction('p0')).ok).toBe(false)
    expect(row('p0')).toMatchObject({ is_visible: true, draft_version: 1, deleted_at: null })
  })

  it('a filled table only gets the missing built-ins, as drafts; the trash counts as present', async () => {
    row('p1').deleted_at = 'x'
    expect(await loadBuiltInProgramsAction()).toMatchObject({ ok: true })
    expect(h.rows).toHaveLength(sampleProgramsSeed.length)
    expect(h.rows.filter((r) => r.slug === b.slug)).toHaveLength(1)
    expect(h.rows[2]).toMatchObject({ position: 3, is_visible: false, content: null })
    expect((await loadBuiltInProgramsAction()).ok).toBe(false)
  })

  it('loads the whole built-in list live into an empty table', async () => {
    h.rows = []
    expect((await saveProgramAction(null, a, '', 0)).ok).toBe(false)
    expect((await loadBuiltInProgramsAction()).ok).toBe(true)
    expect(h.rows).toHaveLength(sampleProgramsSeed.length)
    expect(h.rows[0]).toMatchObject({ slug: a.slug, position: 1, is_visible: a.show, content: contentOf(a), draft: contentOf(a) })
    for (const r of h.rows) r.deleted_at = 'x'
    expect((await loadBuiltInProgramsAction()).ok).toBe(false)
  })

  it('says which SQL is missing', async () => {
    h.error = { code: 'PGRST205', message: 'x' }
    expect(await customTourAdmin.load()).toEqual({ ready: false, programs: [] })
    expect((await saveProgramAction('p0', a, '', 1)).message).toContain('0078')
  })
})
