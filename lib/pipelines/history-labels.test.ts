import { describe, expect, it } from 'vitest'
import { CONTENT_HISTORY_ACTIONS, lastAt, toHistoryEntries } from '@/lib/pipelines/history-labels'

const rows = [
  { action: 'content.article.created', createdAt: '2026-12-15T01:00:00Z', actorUserId: 'lan', reason: null },
  { action: 'content.article.updated', createdAt: '2026-12-15T01:30:00Z', actorUserId: 'lan', reason: null },
  { action: 'content.article.in_review', createdAt: '2026-12-15T02:00:00Z', actorUserId: 'lan', reason: null },
  { action: 'content.article.returned', createdAt: '2026-12-15T03:00:00Z', actorUserId: 'ha', reason: 'Thêm giá tour' },
  { action: 'content.article.in_review', createdAt: '2026-12-15T04:00:00Z', actorUserId: 'lan', reason: null },
]

describe('step history', () => {
  it('keeps only step actions, newest first, with names and reasons', () => {
    const entries = toHistoryEntries(rows, CONTENT_HISTORY_ACTIONS, new Map([['lan', 'Lan'], ['ha', 'Hà']]))
    expect(entries.map((e) => e.what)).toEqual(['Gửi duyệt', 'Trả lại người viết', 'Gửi duyệt', 'Tạo bài'])
    expect(entries[1]).toEqual({ at: '2026-12-15T03:00:00Z', who: 'Hà', what: 'Trả lại người viết', reason: 'Thêm giá tour' })
  })

  it('finds when the item last entered a step', () => {
    expect(lastAt(rows, 'content.article.in_review')).toBe('2026-12-15T04:00:00Z')
    expect(lastAt(rows, 'content.article.approved')).toBeNull()
  })

  it('an unknown actor shows as staff, no actor as the system', () => {
    const entries = toHistoryEntries([{ ...rows[0], actorUserId: 'x' }, { ...rows[2], actorUserId: null }], CONTENT_HISTORY_ACTIONS, new Map())
    expect(entries.map((e) => e.who)).toEqual(['Hệ thống', 'Nhân viên'])
  })
})
