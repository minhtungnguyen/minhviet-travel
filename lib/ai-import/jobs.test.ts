import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/cms/page-content', () => ({ cmsWebsiteId: () => 'w1' }))
const { admin } = vi.hoisted(() => ({ admin: { current: null as unknown } }))
vi.mock('@/shared/supabase/admin-client', () => ({ getAdminSupabaseClient: () => admin.current }))

import { createClient } from '@supabase/supabase-js'
import { breakerState, findDuplicateFiles } from '@/lib/ai-import/jobs'

/** Real supabase-js, fake network: checks the request it actually sends. */
function answer(rows: (url: URL) => unknown[]) {
  const urls: URL[] = []
  admin.current = createClient('http://db.test', 'k', {
    global: {
      fetch: async (input) => {
        const url = new URL(String(input))
        urls.push(url)
        return new Response(JSON.stringify(rows(url)), { status: 200, headers: { 'content-type': 'application/json' } })
      },
    },
  })
  return urls
}

it('looks up a duplicate file with a JSON filter the jsonb column accepts', async () => {
  const urls = answer(() => [{ id: 'j1', status: 'ready', created_at: '2026-12-22T00:00:00Z' }])
  expect(await findDuplicateFiles('w1', [{ name: 'a.pdf', sha256: 'abc' }])).toMatchObject([{ jobId: 'j1', fileName: 'a.pdf' }])
  expect(urls[0].searchParams.get('source_files')).toBe('cs.[{"sha256":"abc"}]')
})

describe('breaker after a reached spend limit', () => {
  const fault = { finished_at: '2026-12-23T03:24:25Z', error: '[config:usage_limit] Tài khoản Claude đã chạm hạn mức. Tự mở lại lúc 07:00 ngày 01/01/2027 (giờ Việt Nam).' }
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    answer((url) => (url.searchParams.get('status') === 'eq.failed' ? [fault] : []))
  })
  afterEach(() => vi.useRealTimers())

  it('stays open until the date Claude gave, then closes by itself', async () => {
    vi.setSystemTime(new Date('2026-12-31T23:00:00Z'))
    expect(await breakerState('w1')).toMatchObject({ open: true, error: { code: 'usage_limit' } })
    vi.setSystemTime(new Date('2027-01-01T00:01:00Z'))
    expect((await breakerState('w1')).open).toBe(false)
  })
})
