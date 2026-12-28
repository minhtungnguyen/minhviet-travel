import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ replies: [] as unknown[], calls: [] as { messages: unknown[] }[], off: false }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/ai-hub/switches', () => ({
  assertAiOn: async () => {
    if (h.off) throw new Error('AI đang tắt')
  },
}))
vi.mock('@anthropic-ai/sdk', async (original) => {
  const real = (await original()) as { default: object }
  class Fake {
    beta = {
      messages: {
        stream: (req: { messages: unknown[] }) => {
          h.calls.push({ messages: [...req.messages] })
          return { finalMessage: async () => h.replies.shift() }
        },
      },
    }
  }
  // Keep the SDK's error classes: classifyClaudeError sorts by them.
  Object.setPrototypeOf(Fake, real.default)
  return { default: Fake }
})

import { runSpend, writeNewsDraft } from '@/lib/ai-marketing/claude'

const reply = (text: string, stop_reason = 'end_turn') => ({ model: 'claude-sonnet-5-5', stop_reason, content: [{ type: 'text', text }], usage: { input_tokens: 1000, output_tokens: 1000, server_tool_use: { web_search_requests: 2, web_fetch_requests: 0 } } })
const input = { today: '2026-12-22', topic: { title: 'T', brief: '', productArea: 'visa' as const }, sources: [{ domain: 'vnexpress.net', name: 'VnExpress', tier: 'news' as const }], recentUrls: [], newsMaxAgeDays: 10, styleNote: '', domains: ['vnexpress.net'] }
const NO_NEWS = '{"status":"no_news","reason":"Không có tin mới"}'

beforeEach(() => {
  process.env.ANTHROPIC_API_KEY = 'test'
  h.replies = []
  h.calls = []
  h.off = false
})

describe('writeNewsDraft', () => {
  it('asks once for a corrected answer and counts both calls', async () => {
    h.replies = [reply('Tôi không tìm thấy tin nào.'), reply(NO_NEWS)]
    const r = await writeNewsDraft(input)
    expect(r.draft.status).toBe('no_news')
    expect(h.calls.map((c) => c.messages.length)).toEqual([1, 3])
    expect(r.usage.outputTokens).toBe(2000)
    expect(r.searchCount).toBe(4)
  })
  it('stops after one correction, says what was wrong and keeps the cost', async () => {
    h.replies = [reply('{"status":"ok"}'), reply('{"status":"ok"}'), reply(NO_NEWS)]
    const error = await writeNewsDraft(input).catch((e: unknown) => e)
    expect((error as Error).message).toContain('scope')
    expect(h.calls).toHaveLength(2)
    // 2 × (1,000 in × 2 + 1,000 out × 10) / 1M + 4 searches × 0.01
    expect(runSpend(error)?.costUsd).toBeCloseTo(0.064)
  })
  const story = (publishedOn: string) => {
    const p = Array.from({ length: 130 }, () => 'chữ').join(' ')
    return JSON.stringify({ status: 'ok', reason: null, scope: 'domestic', place: null, haiPhongSection: null, title: 'Tin', excerpt: 'Tóm tắt', sections: [{ heading: 'A', paragraphs: [p] }, { heading: 'B', paragraphs: [p] }], tips: [], sources: [{ url: 'https://vnexpress.net/a', title: 'a', publisher: 'VnExpress', publishedOn, usedFor: null }], social: { facebook: 'a', zalo: 'a', tiktok: 'a', google_business: 'a' }, hashtags: [] })
  }
  it('asks once to replace old news and keeps the corrected story', async () => {
    h.replies = [reply(story('2026-12-01')), reply(story('2026-12-20'))]
    const r = await writeNewsDraft(input)
    expect(r.draft.status).toBe('ok')
    expect(h.calls).toHaveLength(2)
    expect(JSON.stringify(h.calls[1].messages[2])).toContain('01/12/2026')
  })
  it('gives the topic up when the news is still old, and says why', async () => {
    h.replies = [reply(story('2026-12-01')), reply(story('2026-12-01'))]
    const r = await writeNewsDraft(input)
    expect(r.draft.status).toBe('no_news')
    expect(r.draft.reason).toContain('cũ hơn 10 ngày')
    expect(h.calls).toHaveLength(2)
  })
  it('carries on after a paused search', async () => {
    h.replies = [reply('', 'pause_turn'), reply(NO_NEWS)]
    expect((await writeNewsDraft(input)).draft.status).toBe('no_news')
  })
  it('never reaches Claude while its switch is off', async () => {
    h.off = true
    await expect(writeNewsDraft(input)).rejects.toThrow('AI đang tắt')
    expect(h.calls).toHaveLength(0)
  })
})
