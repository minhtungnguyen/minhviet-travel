import { beforeEach, describe, expect, it, vi } from 'vitest'
import { studentPrograms } from '@/lib/student-tours/programs-store'
import { studentToursContentSeed } from '@/lib/student-tours/student-tours-seed'

type Row = Record<string, unknown>
const h = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], cms: [] as unknown[], permissions: new Set<string>(), expired: 0, error: null as unknown }))

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/shared/cache/public-data', () => ({ expirePublicData: () => void h.expired++ }))
vi.mock('@/shared/auth/session', () => ({ resolveActor: async () => ({ userId: 'u', organizationId: 'o' }), hasPermission: (_: unknown, p: string) => h.permissions.has(p) }))
vi.mock('@/modules/audit/application/audit.service', () => ({ recordAuditLog: vi.fn() }))
/** The CMS page as staff published it: one programme edited, one taken out. */
vi.mock('@/lib/cms/page-content', () => ({ cmsWebsiteId: () => 'w', getCmsPageContent: async () => ({ programs: { items: h.cms } }) }))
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

import { loadStudentProgramsAction, moveStudentProgramAction, publishStudentProgramAction, saveStudentProgramAction } from '@/app/admin/tour-hoc-sinh/actions'

const items = studentToursContentSeed.programs.items
const row = (slug: string) => h.rows.find((r) => r.slug === slug)!

beforeEach(() => {
  h.rows = []
  h.cms = [{ ...items[0], title: 'Owner đã sửa' }, { ...items[1], published: false }, ...items.slice(2, -1)]
  h.permissions = new Set(['cms.page.read', 'cms.page.update', 'cms.page.publish'])
  h.expired = 0
  h.error = null
})

describe('Tour học sinh, sinh viên: từng chương trình một', () => {
  it('loads what the CMS page shows now, not the list in the code', async () => {
    expect(await loadStudentProgramsAction()).toMatchObject({ ok: true })
    expect(h.rows).toHaveLength(items.length - 1)
    expect(h.rows[0]).toMatchObject({ slug: items[0].slug, is_visible: true, is_featured: items[0].featured, content: { title: 'Owner đã sửa' } })
    expect(h.rows[1].is_visible).toBe(false)
    // Afterwards the ones only in the code can be added, as drafts.
    expect(await loadStudentProgramsAction()).toMatchObject({ ok: true })
    expect(row(items.at(-1)!.slug)).toMatchObject({ is_visible: false, content: null })
    expect(row(items[0].slug).content).toMatchObject({ title: 'Owner đã sửa' })
  })

  it('saves a draft with the school kept apart, then publishes that one alone', async () => {
    await loadStudentProgramsAction()
    const p = items[0]
    const id = String(row(p.slug).id)
    const saved = await saveStudentProgramAction(id, { ...p, title: 'Tên mới' }, 'Trường A', 1)
    expect(saved).toMatchObject({ ok: true })
    expect(row(p.slug)).toMatchObject({ client_name: 'Trường A', content: { title: 'Owner đã sửa' } })
    expect(JSON.stringify(row(p.slug).draft)).not.toContain('Trường A')
    expect(await publishStudentProgramAction(id, saved.ok ? saved.version! : 0)).toMatchObject({ ok: true })
    expect(row(p.slug).content).toEqual(studentPrograms.contentOf({ ...p, title: 'Tên mới' }))
  })

  it('needs a cover or "chưa có ảnh", and moves only inside a cấp học', async () => {
    await loadStudentProgramsAction()
    const id = String(h.rows[0].id)
    expect(await saveStudentProgramAction(id, { ...items[0], cover: { src: '', alt: 'x' } }, '', 1)).toMatchObject({ ok: false, errors: [{ path: 'cover.src' }] })
    const last = h.rows.filter((r) => (r.draft as Row).level === items[0].level).at(-1)!
    const before = h.rows.map((r) => r.position)
    await moveStudentProgramAction(String(last.id), 1)
    expect(h.rows.map((r) => r.position)).toEqual(before)
  })

  it('says which SQL is missing', async () => {
    h.error = { code: 'PGRST205', message: 'x' }
    expect((await saveStudentProgramAction('p0', items[0], '', 1)).message).toContain('0080')
  })
})
