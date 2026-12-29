import { beforeEach, describe, expect, it, vi } from 'vitest'

const ID = '0b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
const NOW = new Date('2026-12-29T01:00:00Z')
const h = vi.hoisted(() => ({
  row: {} as Record<string, unknown>,
  calls: [] as string[],
  sent: [] as { method: string; body: Record<string, unknown> }[],
  allowed: true,
  outcome: 'ok' as string,
  rpcError: null as { message: string } | null,
  selectError: null as { code: string; message: string } | null,
  sendFails: false,
  enabled: true,
  connected: false,
  fanpage: true,
  source: true,
  facebook: [] as Record<string, unknown>[],
  facebookResult: null as unknown,
  release: null as null | Promise<void>,
}))

vi.mock('server-only', () => ({}))
vi.mock('@/modules/audit/application/audit.service', () => ({ recordAuditLog: async (i: { action: string }) => void h.calls.push(`audit:${i.action}`) }))
vi.mock('@/lib/cms/page-content', () => ({
  cmsWebsiteId: () => 'web',
  getCmsPageContent: async () => ({ daily: { enabled: h.enabled, maxOpen: 3 }, fanpage: { enabled: h.fanpage }, codeLines: { article: 'Nhắn mã {ma} để được tư vấn.' } }),
}))
vi.mock('@/lib/share-kit/sources', () => ({ getShareSource: async () => (h.source ? { image: { src: '/bia-moi.jpg', alt: '' } } : null) }))
vi.mock('@/lib/share-kit/facebook-page', () => {
  class FacebookPageError extends Error {
    constructor(public kind: string, message: string) {
      super(message)
    }
  }
  return {
    FacebookPageError,
    facebookPageConfig: () => (h.connected ? { pageId: '1', token: 't' } : null),
    postToFacebookPage: async (_c: unknown, input: Record<string, unknown>) => {
      h.facebook.push(input)
      if (h.release) await h.release
      if (typeof h.facebookResult === 'string') throw new FacebookPageError(h.facebookResult, 'lỗi')
      return h.facebookResult
    },
  }
})
vi.mock('@/lib/ai-marketing/telegram/bot', () => ({
  telegramBotToken: () => 'test-token',
  callTelegram: async (method: string, body: Record<string, unknown>) => void h.sent.push({ method, body }),
  sendHtml: async (chat: number, text: string, extra = {}) => {
    if (h.sendFails) throw new Error('blocked')
    h.sent.push({ method: 'sendMessage', body: { chat_id: chat, text, ...extra } })
  },
}))
vi.mock('@/lib/ai-marketing/telegram/links', () => ({ actorOfTelegram: async () => (h.allowed ? { userId: 'u', organizationId: 'org' } : null), approverChats: async () => [7] }))
vi.mock('@/shared/supabase/admin-client', () => ({
  getAdminSupabaseClient: () => ({
    rpc: async (_name: string, args: Record<string, unknown>) => {
      h.calls.push(`rpc:${args.p_actor}`)
      return { data: h.outcome, error: h.rpcError }
    },
    from: (table: string) => {
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'in', 'is', 'gte', 'lte', 'lt', 'not', 'neq', 'order', 'limit']) q[m] = () => q
      q.update = (patch: Record<string, unknown>) => (h.calls.push(`update:${JSON.stringify(patch)}`), q)
      q.maybeSingle = async () => ({ data: h.row, error: null })
      q.then = (ok: (v: unknown) => unknown) => {
        const data = table === 'share_kit_posts' ? [h.row] : table === 'content_articles' ? [{ slug: 'bai' }] : []
        return Promise.resolve(table === 'share_kit_posts' && h.selectError ? { data: null, error: h.selectError } : { data, error: null }).then(ok)
      }
      return q
    },
  }),
}))

import { dailyCallback, shareVersion, type DailyAction } from '@/lib/share-kit/daily-post'
import { handleDailyPress, runDailyPost, sendArticlePosts } from '@/lib/share-kit/daily-telegram'

const version = () => shareVersion({ caption: String(h.row.caption), shareUrl: String(h.row.share_url), imageUrl: String(h.row.image_url) })
const press = (action: DailyAction, v = version(), type = 'private') =>
  handleDailyPress({ id: 'q', data: dailyCallback(action, ID, v), from: { id: 7 }, message: { message_id: 5, chat: { id: 7, type } } }, NOW)
const texts = () => h.sent.map((s) => String(s.body.text ?? '')).join('\n')

beforeEach(() => {
  Object.assign(h, { calls: [], sent: [], allowed: true, outcome: 'ok', rpcError: null, selectError: null, sendFails: false, enabled: true, connected: false, fanpage: true, source: true, facebook: [], release: null, facebookResult: { url: 'https://www.facebook.com/1_2', already: false, withPhoto: true } })
  h.row = { id: ID, content_type: 'article', content_ref: 'bai', content_title: 'Bài thử', channel: 'facebook', caption: 'Nội dung', share_url: 'https://www.minhviettravel.com/tin-tuc/bai', image_url: '/bia-cu.jpg', status: 'draft', post_code: 'HQ47', created_at: '2026-12-27T00:00:00Z', scheduled_at: null, offered_at: null, remind_on: null, ai_job_id: null }
})

describe('08:00', () => {
  it('sends the cover the page has now, the text with its code, and the buttons', async () => {
    expect(await runDailyPost(NOW)).toEqual({ sent: 1, result: 'new' })
    expect(h.sent.find((s) => s.method === 'sendPhoto')?.body.photo).toMatch(/\/bia-moi\.jpg$/)
    expect(texts()).toContain('Nhắn mã HQ47')
    expect(h.calls).toEqual([`update:${JSON.stringify({ offered_at: NOW.toISOString(), remind_on: null })}`])
  })
  it('gives the story back when nothing could be sent', async () => {
    h.sendFails = true
    expect((await runDailyPost(NOW)).sent).toBe(0)
    expect(h.calls.at(-1)).toBe('update:{"offered_at":null,"remind_on":null}')
  })
  it('does nothing before the SQL or when switched off', async () => {
    h.selectError = { code: '42703', message: 'no column' }
    expect((await runDailyPost(NOW)).result).toBe('no_sql')
    h.enabled = false
    expect((await runDailyPost(NOW)).result).toBe('off')
    expect(h.sent).toEqual([])
  })
})

describe('ngay sau khi đăng bài web', () => {
  it('sends the post with its buttons and counts it as the story of the day', async () => {
    expect(await sendArticlePosts(7, 'job', NOW)).toEqual({ sent: 1, left: 0 })
    expect(texts()).toContain('Bài mạng xã hội cho bài vừa đăng')
    expect(texts()).toContain('Nhắn mã HQ47')
    expect(JSON.stringify(h.sent)).toContain('Đã đăng')
    expect(h.calls).toEqual([`update:${JSON.stringify({ offered_at: NOW.toISOString(), remind_on: null })}`])
  })
  it.each([
    ['a TikTok script', { channel: 'tiktok' }],
    ['a post planned for a later day', { scheduled_at: '2026-12-31T02:00:00Z' }],
  ])('leaves %s to Admin', async (_name, patch) => {
    Object.assign(h.row, patch)
    expect(await sendArticlePosts(7, 'job', NOW)).toEqual({ sent: 0, left: 1 })
    expect(h.sent).toEqual([])
    expect(h.calls).toEqual([])
  })
  it('does not send a second story at 08:00 the same day', async () => {
    h.row.offered_at = '2026-12-29T00:30:00Z'
    expect((await runDailyPost(NOW)).result).toBe('sent_today')
  })
  it('08:00 presents a scheduled article as new, not as left over', async () => {
    h.row.remind_on = '2026-12-29'
    expect((await runDailyPost(NOW)).result).toBe('again')
    expect(texts()).toContain('Bài nên đăng hôm nay')
  })
})

describe('nút', () => {
  it('Đã đăng: records it as the person who pressed', async () => {
    await press('posted')
    expect(h.calls).toEqual(['rpc:u', 'audit:share_kit.shared'])
    expect(texts()).toContain('Đã ghi nhận đăng')
  })
  it('Đã đăng on an edited post: sends the new text, records nothing', async () => {
    await press('posted', 'f'.repeat(32))
    expect(h.calls).toEqual([])
    expect(texts()).toContain('đã được sửa')
    expect(texts()).toContain('<pre>')
  })
  it('refused by the database: says so, keeps the buttons', async () => {
    h.rpcError = { message: 'no right' }
    await press('posted')
    expect(h.calls).toEqual(['rpc:u'])
    expect(h.sent.some((s) => s.method === 'editMessageReplyMarkup')).toBe(false)
    expect(texts()).toContain('Chưa ghi nhận được')
  })
  it('Để mai: comes back tomorrow', async () => {
    await press('later')
    expect(h.calls).toEqual(['update:{"remind_on":"2026-12-30"}'])
  })
  it('Bỏ asks first, then archives', async () => {
    await press('drop')
    expect(h.calls).toEqual([])
    await press('drop_yes')
    expect(h.calls).toEqual(['update:{"status":"archived"}', 'audit:share_kit.archive'])
  })
  it('strangers and groups change nothing', async () => {
    await press('drop_yes', version(), 'group')
    h.allowed = false
    await press('posted')
    expect(h.calls).toEqual([])
  })
  it('leaves other buttons alone', async () => expect(await handleDailyPress({ id: 'q', data: 'am:p:x', from: { id: 7 } })).toBe(false))
})

describe('Đăng lên Fanpage', () => {
  beforeEach(() => void (h.connected = true))
  const lastButtons = () => JSON.stringify(h.sent.filter((s) => s.method === 'editMessageReplyMarkup').at(-1)?.body.reply_markup)

  it('the button shows only for Facebook, when connected and switched on', async () => {
    const shown = async () => {
      h.sent = []
      await sendArticlePosts(7, 'job', NOW)
      return JSON.stringify(h.sent).includes('Đăng lên Fanpage')
    }
    expect(await shown()).toBe(true)
    h.fanpage = false
    expect(await shown()).toBe(false)
    h.fanpage = true
    h.connected = false
    expect(await shown()).toBe(false)
    h.connected = true
    h.row.channel = 'zalo'
    expect(await shown()).toBe(false)
  })
  it('posts the words with the code and the cover of today, then records it with the link', async () => {
    await press('fanpage')
    expect(h.facebook).toEqual([{ text: 'Nội dung\n\nNhắn mã HQ47 để được tư vấn.', link: h.row.share_url, imageSrc: '/bia-moi.jpg', postCode: 'HQ47' }])
    expect(h.calls).toEqual(['rpc:u', 'update:{"shared_post_url":"https://www.facebook.com/1_2"}', 'audit:share_kit.shared'])
    expect(texts()).toContain('Đã đăng lên Fanpage')
    expect(lastButtons()).toBe('{"inline_keyboard":[]}')
  })
  it.each([
    ['an edited post', () => press('fanpage', 'f'.repeat(32))],
    ['a post already shared', () => ((h.row.status = 'shared'), press('fanpage'))],
    ['a page no longer on the web', () => ((h.source = false), press('fanpage'))],
    ['the switch turned off', () => ((h.fanpage = false), press('fanpage'))],
    ['a stranger', () => ((h.allowed = false), press('fanpage'))],
  ])('does not post %s', async (_name, go) => {
    await go()
    expect(h.facebook).toEqual([])
    expect(h.calls).toEqual([])
  })
  it.each([
    ['key', 'cần nối lại'],
    ['refused', 'từ chối'],
    ['unclear', 'chưa biết bài đã lên'],
  ])('%s error: records nothing and gives the buttons back', async (kind, words) => {
    h.facebookResult = kind
    await press('fanpage')
    expect(h.calls).toEqual([])
    expect(texts()).toContain(words)
    expect(lastButtons()).toContain('Đăng lên Fanpage')
  })
  it('posted but not recorded: says not to post again', async () => {
    h.rpcError = { message: 'down' }
    await press('fanpage')
    expect(texts()).toContain('không cần đăng lại')
    expect(lastButtons()).toContain('Đã đăng')
  })
  it('two presses at once post one time', async () => {
    let free = () => {}
    h.release = new Promise<void>((ok) => (free = ok))
    const first = press('fanpage')
    await vi.waitFor(() => expect(h.facebook).toHaveLength(1))
    await press('fanpage')
    free()
    await first
    expect(h.facebook).toHaveLength(1)
    expect(texts()).toContain('đang được đăng')
  })
})
