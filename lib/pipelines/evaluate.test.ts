import { describe, expect, it } from 'vitest'
import { AI_IMPORT_PIPELINE, CONTENT_PIPELINE, LEAD_PIPELINE, PIPELINES, PRODUCT_PIPELINE } from '@/lib/pipelines/definitions'
import { actionsFor, addWorkingDays, buildPipelineView, checkReason, findAction, selfApprovalBlocked } from '@/lib/pipelines/evaluate'
import { PERMISSION_META } from '@/lib/admin/permission-catalog'

const WRITER = { userId: 'lan', roles: ['CONTENT_WRITER'], permissions: new Set(['content.article.read', 'content.article.update']) }
const EDITOR = { userId: 'ha', roles: ['CONTENT_EDITOR'], permissions: new Set(['content.article.update', 'content.article.review', 'content.article.publish']) }
const OWNER = { userId: 'owner', roles: ['SUPER_ADMIN'], permissions: new Set(['content.article.update', 'content.article.review', 'content.article.publish']) }

describe('pipeline definitions', () => {
  it('every action starts and ends on a declared step, and every permission key is a real one', () => {
    for (const def of Object.values(PIPELINES)) {
      const keys = new Set(def.steps.map((s) => s.key))
      for (const k of def.mainPath) expect(keys.has(k)).toBe(true)
      for (const a of def.actions) {
        for (const f of a.from) expect(keys.has(f), `${def.key}.${a.key} from ${f}`).toBe(true)
        expect(keys.has(a.to), `${def.key}.${a.key} to ${a.to}`).toBe(true)
        for (const p of a.permissions) expect(PERMISSION_META[p], p).toBeDefined()
      }
    }
  })

  it('content statuses match the database enum', () => {
    expect(CONTENT_PIPELINE.steps.map((s) => s.key).sort()).toEqual(['APPROVED', 'ARCHIVED', 'DRAFT', 'IN_REVIEW', 'PUBLISHED', 'SCHEDULED'])
    expect(AI_IMPORT_PIPELINE.steps.map((s) => s.key).sort()).toEqual(['failed', 'imported', 'processing', 'queued', 'ready', 'rejected'])
    expect(PRODUCT_PIPELINE.mainPath).toEqual(['DRAFT', 'PUBLISHED'])
    expect(LEAD_PIPELINE.steps).toHaveLength(6)
  })
})

describe('who may press what', () => {
  it('a writer may submit but sees approve/return locked with the missing right', () => {
    const atReview = actionsFor(CONTENT_PIPELINE, 'IN_REVIEW', WRITER, { createdBy: 'lan' })
    expect(atReview.find((a) => a.key === 'approve')).toMatchObject({ allowed: false, why: expect.stringContaining('Duyệt bài') })
    expect(actionsFor(CONTENT_PIPELINE, 'DRAFT', WRITER, { createdBy: 'lan' })).toEqual([expect.objectContaining({ key: 'submit', allowed: true })])
  })

  it('an editor cannot approve their own post; a Quản trị viên can', () => {
    expect(selfApprovalBlocked(EDITOR, { createdBy: 'ha' })).toBe(true)
    expect(selfApprovalBlocked(EDITOR, { createdBy: 'lan' })).toBe(false)
    expect(selfApprovalBlocked(OWNER, { createdBy: 'owner' })).toBe(false)
    expect(selfApprovalBlocked(EDITOR, { createdBy: null })).toBe(false)
    const approve = actionsFor(CONTENT_PIPELINE, 'IN_REVIEW', EDITOR, { createdBy: 'ha' }).find((a) => a.key === 'approve')
    expect(approve).toMatchObject({ allowed: false, why: expect.stringContaining('Không tự duyệt') })
  })

  it('return and reject need a real reason', () => {
    const ret = findAction(CONTENT_PIPELINE, 'return')!
    expect(checkReason(ret, '')).toMatchObject({ ok: false })
    expect(checkReason(ret, ' ok ')).toMatchObject({ ok: false })
    expect(checkReason(ret, 'Thiếu  giá\n tour')).toEqual({ ok: true, reason: 'Thiếu giá tour' })
    expect(checkReason(ret, 'x'.repeat(501))).toMatchObject({ ok: false })
    expect(checkReason(findAction(AI_IMPORT_PIPELINE, 'reject')!, '')).toMatchObject({ ok: false })
    expect(checkReason(findAction(CONTENT_PIPELINE, 'submit')!, '')).toEqual({ ok: true, reason: '' })
  })
})

describe('deadlines (1 working day, Monday–Saturday, Vietnam time)', () => {
  it('skips Sunday only and keeps the clock time', () => {
    // Friday 16:00 VN = 09:00Z → Saturday 16:00 VN
    expect(addWorkingDays(new Date('2026-12-18T09:00:00Z'), 1).toISOString()).toBe('2026-12-19T09:00:00.000Z')
    // Tuesday → Wednesday
    expect(addWorkingDays(new Date('2026-12-15T02:00:00Z'), 1).toISOString()).toBe('2026-12-16T02:00:00.000Z')
    // Saturday 10:00 VN → Monday 10:00 VN
    expect(addWorkingDays(new Date('2026-12-19T03:00:00Z'), 1).toISOString()).toBe('2026-12-21T03:00:00.000Z')
    // Saturday 23:30 VN (16:30Z, still Saturday in VN) → Monday 23:30 VN
    expect(addWorkingDays(new Date('2026-12-19T16:30:00Z'), 1).toISOString()).toBe('2026-12-21T16:30:00.000Z')
  })
})

describe('buildPipelineView', () => {
  it('shows progress, holder, overdue deadline and guide overrides', () => {
    const view = buildPipelineView(
      CONTENT_PIPELINE,
      'IN_REVIEW',
      EDITOR,
      { createdBy: 'lan', holderName: 'Lan', enteredStepAt: '2026-12-15T02:00:00Z', guide: { IN_REVIEW: { next: 'Đọc trong ngày', guide: ['A'] } } },
      new Date('2026-12-17T00:00:00Z'),
    )
    expect(view.progress.map((p) => p.state)).toEqual(['done', 'current', 'todo', 'todo'])
    expect(view.current).toMatchObject({ position: 2, total: 4, holder: 'Biên tập viên hoặc Quản trị viên', next: 'Đọc trong ngày', due: { overdue: true } })
    expect(view.guide).toEqual(['A'])
    expect(view.actions.map((a) => [a.key, a.allowed])).toEqual([
      ['approve', true],
      ['return', true],
    ])
  })

  it('names the writer at Nháp and has no deadline there', () => {
    const view = buildPipelineView(CONTENT_PIPELINE, 'DRAFT', WRITER, { createdBy: 'lan', holderName: 'Lan', enteredStepAt: '2026-12-01T00:00:00Z' })
    expect(view.current.holder).toBe('Lan (người viết)')
    expect(view.current.due).toBeUndefined()
  })

  it('a scheduled post shows the steps before Đã đăng as done', () => {
    const view = buildPipelineView(CONTENT_PIPELINE, 'SCHEDULED', OWNER, {})
    expect(view.current.position).toBe(0)
    expect(view.progress.map((p) => p.state)).toEqual(['done', 'done', 'done', 'todo'])
  })

  it('AI Import waiting for review is due one working day after the AI finished', () => {
    const view = buildPipelineView(AI_IMPORT_PIPELINE, 'ready', OWNER, { enteredStepAt: '2026-12-15T02:00:00Z' }, new Date('2026-12-15T05:00:00Z'))
    expect(view.current.due).toEqual({ at: '2026-12-16T02:00:00.000Z', overdue: false })
    expect(view.actions.every((a) => !a.allowed)).toBe(true) // OWNER fixture holds no ai_import.* keys
  })
})
