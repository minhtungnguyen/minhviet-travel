import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ActorContext } from '@/shared/auth/guards'
import { TRASH_KINDS, toTrashRow, trashKind } from '@/lib/trash/kinds'
import { TrashService } from '@/lib/trash/service'

type Row = Record<string, unknown>
const DELETED = '2026-12-28T10:00:00Z'
const actor = (...permissions: string[]) => ({ userId: 'me', organizationId: 'org', websiteIds: [], roles: [], permissions: new Set(permissions) }) as unknown as ActorContext

let tables: Record<string, Row[]>
let updateError: { code?: string; message: string } | null
let hidden: boolean

/** Just enough of a Supabase client: filters, one update, and the website → organization lookup. */
const db = {
  from(table: string) {
    let found = table === 'websites' ? [{ id: 'web', brand_id: 'b', brands: { organization_id: 'org' } }] : [...(tables[table] ?? [])]
    let change: Row | null = null
    const result = () => {
      if (change && updateError) return { data: null, error: updateError }
      if (change && hidden) return { data: [], error: null }
      if (change) found.forEach((r) => Object.assign(r, change))
      return { data: found, error: null, count: found.length }
    }
    const q = {
      select: () => q,
      order: () => q,
      limit: () => q,
      update: (v: Row) => ((change = v), q),
      eq: (c: string, v: unknown) => ((found = found.filter((r) => r[c] === v)), q),
      ilike: (c: string, v: string) => ((found = found.filter((r) => String(r[c]).toLowerCase() === v)), q),
      not: (c: string) => ((found = found.filter((r) => r[c] !== null)), q),
      maybeSingle: async () => ({ data: found[0] ? { ...found[0] } : null, error: null }),
      then: (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok),
    }
    return q
  },
} as unknown as SupabaseClient

const audit = vi.fn(async () => {})
const service = new TrashService(db, audit)

beforeEach(() => {
  audit.mockClear()
  updateError = null
  hidden = false
  tables = {
    content_categories: [{ id: 'cat-deal', website_id: 'web', slug: 'uu-dai' }],
    content_articles: [
      { id: 'a1', website_id: 'web', title: 'Sapa', slug: 'sapa', status: 'PUBLISHED', primary_category_id: 'cat-news', deleted_at: DELETED, updated_by: 'u1' },
      { id: 'a2', website_id: 'web', title: 'Giảm 1 triệu', slug: 'giam', status: 'DRAFT', primary_category_id: 'cat-deal', deleted_at: '2026-12-28T11:00:00Z', updated_by: null },
      { id: 'a3', website_id: 'web', title: 'Đang đăng', slug: 'live', status: 'PUBLISHED', primary_category_id: 'cat-news', deleted_at: null },
    ],
    partners: [{ id: 'p1', website_id: 'web', name: 'Hãng A', is_active: false, deleted_at: DELETED }],
    group_tours: [{ id: 't1', website_id: 'web', name: 'Tour', slug: 'tour', status: 'ARCHIVED', internal_code: 'MV_A_TQ_001', deleted_at: DELETED }],
  }
})

describe('list', () => {
  it('shows only deleted items of the kinds this person may restore, newest first', async () => {
    const all = await service.list(actor('content.article.delete', 'cms.partner.manage'), 'web')
    expect(all.rows.map((r) => [r.kind, r.id])).toEqual([['uu-dai', 'a2'], ['tin-tuc', 'a1'], ['doi-tac', 'p1']])
    expect(all.counts).toEqual({ 'uu-dai': 1, 'tin-tuc': 1, 'doi-tac': 1 })
    expect((await service.list(actor('cms.partner.manage'), 'web')).rows.map((r) => r.id)).toEqual(['p1'])
  })
})

describe('restore', () => {
  it('brings an article back as a draft and logs it', async () => {
    const result = await service.restore(actor('content.article.delete', 'content.article.publish'), 'tin-tuc', 'a1', null, 'req')
    expect(result).toMatchObject({ ok: true, status: 'restored' })
    expect(tables.content_articles[0]).toMatchObject({ status: 'DRAFT', deleted_at: null, updated_by: 'me' })
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'content.article.restored', entityId: 'a1', actorUserId: 'me' }))
  })

  it('refuses without the right, and without the publish right when it was live', async () => {
    await expect(service.restore(actor(), 'tin-tuc', 'a1', null, 'r')).rejects.toThrow()
    await expect(service.restore(actor('content.article.delete'), 'tin-tuc', 'a1', null, 'r')).rejects.toThrow(/quyền đăng/)
    expect(tables.content_articles[0].deleted_at).toBe(DELETED)
  })

  it('never touches an item that is not in the trash', async () => {
    const result = await service.restore(actor('content.article.delete'), 'tin-tuc', 'a3', null, 'r')
    expect(result).toMatchObject({ ok: true, status: 'already_live' })
    expect(tables.content_articles[2].status).toBe('PUBLISHED')
    expect(audit).not.toHaveBeenCalled()
  })

  it('asks for another address or name when the old one is taken, then uses it', async () => {
    updateError = { code: '23505', message: 'duplicate key value violates unique constraint "partners_website_name_idx"' }
    const who = actor('cms.partner.manage')
    expect(await service.restore(who, 'doi-tac', 'p1', null, 'r')).toEqual({ ok: false, status: 'taken', label: 'Tên đối tác', value: 'Hãng A', suggestion: 'Hãng A (2)' })
    updateError = null
    await service.restore(who, 'doi-tac', 'p1', 'Hãng A mới', 'r')
    expect(tables.partners[0]).toMatchObject({ name: 'Hãng A mới', is_active: false, deleted_at: null })
  })

  it('names the tour code when that is what clashes', async () => {
    updateError = { code: '23505', message: 'duplicate key value violates unique constraint "group_tours_internal_code_uniq"' }
    await expect(service.restore(actor('group_tour.manage'), 'tour-ghep', 't1', null, 'r')).rejects.toThrow(/MV_A_TQ_001/)
  })

  it('does not report success when the database changed nothing', async () => {
    hidden = true
    await expect(service.restore(actor('cms.partner.manage'), 'doi-tac', 'p1', null, 'r')).rejects.toThrow(/Chưa khôi phục được/)
    expect(audit).not.toHaveBeenCalled()
  })
})

describe('kinds', () => {
  it('never restores anything straight onto the website', () => {
    for (const k of TRASH_KINDS) {
      expect(k.restored.status ?? 'none').not.toMatch(/PUBLISHED|APPROVED|SCHEDULED/)
      expect(k.restored.is_active ?? false).toBe(false)
      expect('status' in k.restored || 'is_active' in k.restored || 'is_visible' in k.restored).toBe(true)
      expect(k.restored.is_visible ?? false).toBe(false)
    }
  })

  it('never reads a customer phone or email', () => {
    for (const k of TRASH_KINDS) expect(k.columns).not.toMatch(/email|phone|client_name/)
  })

  it('shows a comment by its author and first words', () => {
    const row = toTrashRow(trashKind('binh-luan')!, { id: 'c', author_name: 'Lan', body: 'x'.repeat(200), page_title: 'Tour Nhật', deleted_at: DELETED })
    expect(row.title).toBe(`Lan: ${'x'.repeat(120)}…`)
    expect(row.detail).toBe('Tour Nhật')
  })
})
