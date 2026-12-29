import { beforeEach, describe, expect, it, vi } from 'vitest'

const ID = '0b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
const h = vi.hoisted(() => ({
  calls: [] as string[],
  sent: [] as { method: string; body: Record<string, unknown> }[],
  allowed: true,
  job: {} as Record<string, unknown>,
  article: {} as Record<string, unknown>,
  shareRows: [] as { id: string }[],
  posts: { sent: 2, left: 0 } as { sent: number; left: number } | null,
}))

vi.mock('@/lib/share-kit/daily-telegram', () => ({
  handleDailyPress: async () => false,
  sendArticlePosts: async (chat: number, job: string) => {
    h.calls.push(`send-posts:${chat}:${job}`)
    if (!h.posts) throw new Error('down')
    return h.posts
  },
  remindArticlePosts: async (_job: string, day: string) => void h.calls.push(`remind:${day}`),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/shared/organization/resolve-website-organization', () => ({ resolveWebsiteOrganizationId: async () => 'org' }))
vi.mock('@/modules/audit/application/audit.service', () => ({ recordAuditLog: async (i: { action: string }) => void h.calls.push(`audit:${i.action}`) }))
vi.mock('@/lib/content/revalidate-news', () => ({ revalidateNews: () => h.calls.push('revalidate') }))
vi.mock('@/lib/ai-marketing/telegram/bot', () => ({
  telegramBotToken: () => 'test-token',
  callTelegram: async (method: string, body: Record<string, unknown>) => (h.sent.push({ method, body }), { message_id: 1 }),
  sendHtml: async (chat: number, text: string, extra = {}) => (h.sent.push({ method: 'sendMessage', body: { chat_id: chat, text, ...extra } }), { message_id: 1 }),
}))
vi.mock('@/lib/ai-marketing/telegram/links', () => ({
  actorOfTelegram: async () => (h.allowed ? { userId: 'u', organizationId: 'org', roles: ['SUPER_ADMIN'], permissions: new Set(), websiteIds: [], accountStatus: 'ACTIVE' } : null),
  approver: async () => (h.allowed ? {} : null),
  approverChats: async () => [7],
  saveLink: async () => void h.calls.push('saveLink'),
}))
vi.mock('@/shared/supabase/admin-client', () => ({
  getAdminSupabaseClient: () => ({
    from: (table: string) => {
      let patch: Record<string, unknown> | null = null
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'in']) q[m] = () => q
      q.update = (p: Record<string, unknown>) => ((patch = p), q)
      q.maybeSingle = async () => ({ data: table === 'ai_marketing_jobs' ? h.job : null })
      q.then = (ok: (v: unknown) => unknown) => {
        if (patch) h.calls.push(`${table}:${JSON.stringify(patch)}`)
        return Promise.resolve({ data: table === 'share_kit_posts' ? h.shareRows : [], error: null }).then(ok)
      }
      return q
    },
  }),
}))
vi.mock('@/modules/content/infrastructure/content.repository', () => ({ SupabaseContentRepository: class { findArticleById = async () => h.article } }))
vi.mock('@/modules/content/application/content.service', () => ({
  ContentService: class {
    getArticle = async () => h.article
    submitForReview = async () => h.calls.push('submit')
    approve = async () => h.calls.push('approve')
    publish = async (_a: unknown, _id: string, i: { publishedAt: string }) => h.calls.push(`publish:${i.publishedAt}`)
    archive = async () => h.calls.push('archive')
    unpublish = async () => h.calls.push('unpublish')
  },
}))

import { handleUpdate } from '@/lib/ai-marketing/telegram/approval'
import { callbackData, editPrompt, makeStartCode, versionOf, type CardAction } from '@/lib/ai-marketing/telegram/card'

const press = (action: CardAction, type = 'private', version = versionOf(h.article as never)) =>
  handleUpdate({ callback_query: { id: 'q', data: callbackData(action, ID, version), from: { id: 7 }, message: { message_id: 5, chat: { id: 7, type } } } })
const texts = () => h.sent.map((s) => String(s.body.text ?? '')).join('\n')
const mutated = () => h.calls.some((c) => /submit|approve|publish|archive/.test(c))

beforeEach(() => {
  h.calls = []
  h.sent = []
  h.allowed = true
  h.shareRows = [{ id: 's1' }, { id: 's2' }]
  h.posts = { sent: 2, left: 0 }
  h.job = { id: ID, website_id: 'w', status: 'ready', article_id: 'a', checks: [], result: { slug: 'tin' }, finished_at: new Date().toISOString(), topic: { title: 'Visa' } }
  h.article = { id: 'a', slug: 'tin', title: 'Tin', excerpt: null, body: [], coverImagePath: null, featuredMediaId: null, status: 'DRAFT' }
})

describe('Telegram approval actions', () => {
  it('publishes through review → approve → publish, then offers to take it down', async () => {
    await press('publish')
    expect(h.calls.slice(0, 2)).toEqual(['submit', 'approve'])
    expect(h.calls[2]).toMatch(/^publish:/)
    expect(h.calls).toContain('revalidate')
    expect(h.calls).toContain('share_kit_posts:{"status":"pending"}')
    expect(JSON.stringify(h.sent)).toContain('Gỡ bài')
  })

  it('schedules for a future 08:00 in Vietnam', async () => {
    await press('schedule')
    const at = h.calls.find((c) => c.startsWith('publish:'))!.slice(8)
    expect(at).toMatch(/T01:00:00\.000Z$/)
    expect(Date.parse(at)).toBeGreaterThan(Date.now())
  })

  it('"Đăng ngay" sends the social posts into the same chat, with no trip to Admin', async () => {
    await press('publish')
    expect(h.calls.at(-1)).toBe(`send-posts:7:${ID}`)
    expect(texts()).not.toContain('/admin/chia-se')
  })

  it('points to Admin only for what Telegram could not take', async () => {
    h.posts = { sent: 1, left: 1 }
    await press('publish')
    expect(texts()).toContain('Còn 1 bài mạng xã hội')
    h.posts = null
    h.sent = []
    await press('publish')
    expect(texts()).toContain('✅ Đã đăng')
    expect(texts()).toContain('Chưa gửi được bài mạng xã hội')
  })

  it('"Hẹn 08:00" keeps the posts for the 08:00 message of that day', async () => {
    await press('schedule')
    const at = h.calls.find((c) => c.startsWith('publish:'))!.slice(8)
    expect(h.calls).toContain(`remind:${at.slice(0, 10)}`)
    expect(h.calls.some((c) => c.startsWith('send-posts'))).toBe(false)
  })

  it('an article without social posts says nothing about them', async () => {
    h.shareRows = []
    await press('publish')
    await press('schedule')
    expect(h.calls.some((c) => /^(send-posts|remind)/.test(c))).toBe(false)
    expect(texts()).not.toContain('mạng xã hội')
  })

  it.each([
    ['unknown Telegram account', () => void (h.allowed = false), 'private'],
    ['a group chat', () => undefined, 'supergroup'],
  ])('refuses %s', async (_name, setup, type) => {
    setup()
    for (const a of ['publish', 'schedule', 'edit', 'drop', 'undo'] as const) await press(a, type)
    expect(h.calls).toEqual([])
    expect(texts()).toContain('không có quyền')
  })

  it('refuses red-flag drafts even when the button is forged', async () => {
    h.job.checks = [{ level: 'error', code: 'banned_word', message: 'x' }]
    await press('publish')
    expect(mutated()).toBe(false)
  })

  it('refuses an edited article and sends the new version', async () => {
    await press('publish', 'private', '0123456789')
    expect(mutated()).toBe(false)
    expect(texts()).toContain('Duyệt bài:')
  })

  it('refuses expired buttons and already published articles', async () => {
    h.job.finished_at = new Date(Date.now() - 8 * 86_400_000).toISOString()
    await press('publish')
    h.job.finished_at = new Date().toISOString()
    h.article.status = 'PUBLISHED'
    await press('publish')
    await press('drop')
    expect(mutated()).toBe(false)
  })

  it('saves the edit note without dropping the stored result', async () => {
    await handleUpdate({ message: { text: 'Rút ngắn mở đầu', from: { id: 7 }, chat: { id: 7, type: 'private' }, reply_to_message: { text: editPrompt('Tin', ID), from: { is_bot: true } } } })
    expect(h.calls).toContain('ai_marketing_jobs:{"result":{"slug":"tin","editNote":"Rút ngắn mở đầu"}}')
  })

  it('links only with a valid code', async () => {
    const start = (text: string) => handleUpdate({ message: { text, from: { id: 7 }, chat: { id: 7, type: 'private' } } })
    await start('/start')
    await start('/start abc')
    expect(h.calls).not.toContain('saveLink')
    await start(`/start ${makeStartCode('test-token', ID)}`)
    expect(h.calls).toContain('saveLink')
  })
})
