import sharp from 'sharp'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const JOB = '0b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
const ART = '1b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
type Row = Record<string, unknown>
const h = vi.hoisted(() => ({
  sent: [] as { method: string; body: Record<string, unknown> }[],
  uploads: [] as { path: string; bytes: number }[],
  allowed: true,
  file: Buffer.alloc(0),
  tables: {} as Record<string, Record<string, unknown>[]>,
}))

vi.mock('server-only', () => ({}))
vi.mock('@/shared/organization/resolve-website-organization', () => ({ resolveWebsiteOrganizationId: async () => 'org' }))
vi.mock('@/modules/audit/application/audit.service', () => ({ recordAuditLog: async () => undefined }))
vi.mock('@/lib/content/revalidate-news', () => ({ revalidateNews: () => undefined }))
vi.mock('@/lib/ai-marketing/telegram/bot', () => ({
  telegramBotToken: () => 'test-token',
  downloadTelegramFile: async () => h.file,
  callTelegram: async (method: string, body: Record<string, unknown>) => (h.sent.push({ method, body }), { message_id: 1 }),
  sendHtml: async (chat: number, text: string, extra = {}) => (h.sent.push({ method: 'sendMessage', body: { chat_id: chat, text, ...extra } }), { message_id: 1 }),
}))
vi.mock('@/lib/ai-marketing/telegram/links', () => ({
  actorOfTelegram: async () => (h.allowed ? { userId: 'u', organizationId: 'org', roles: ['SUPER_ADMIN'], permissions: new Set(['media.asset.upload']), websiteIds: [], accountStatus: 'ACTIVE' } : null),
  approver: async () => null,
  approverChats: async () => [7],
  saveLink: async () => undefined,
}))
/** A tiny table store: enough of the query builder for this flow. */
vi.mock('@/shared/supabase/admin-client', () => ({
  getAdminSupabaseClient: () => ({
    storage: { from: () => ({ upload: async (path: string, data: Buffer) => (h.uploads.push({ path, bytes: data.length }), { error: null }) }) },
    from: (table: string) => {
      const rows = (h.tables[table] ??= [])
      const tests: ((r: Row) => boolean)[] = []
      let patch: Row | null = null
      const run = () => {
        const hit = rows.filter((r) => tests.every((t) => t(r)))
        if (patch) hit.forEach((r) => Object.assign(r, patch))
        return hit
      }
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'gte', 'order', 'limit', 'not', 'is']) q[m] = () => q
      q.eq = (k: string, v: unknown) => (tests.push((r) => r[k] === v), q)
      q.in = (k: string, v: unknown[]) => (tests.push((r) => v.includes(r[k])), q)
      q.update = (p: Row) => ((patch = p), q)
      q.insert = (p: Row) => (rows.push({ id: 'new', ...p }), tests.push((r) => r === rows.at(-1)), q)
      q.maybeSingle = async () => ({ data: run()[0] ?? null, error: null })
      q.single = q.maybeSingle
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: run(), error: null }).then(ok)
      return q
    },
  }),
}))
const article = () => h.tables.content_articles[0] as Row
const domain = () => ({ ...article(), id: ART, slug: 'tin', body: [], excerpt: null, updatedAt: '2026-12-29T00:00:00Z', websiteId: 'w' })
vi.mock('@/modules/content/infrastructure/content.repository', () => ({ SupabaseContentRepository: class { findArticleById = async () => domain() } }))
vi.mock('@/modules/content/application/content.service', () => ({
  ContentService: class {
    getArticle = async () => domain()
    updateArticle = async (_a: unknown, _id: string, input: Row) => void Object.assign(article(), input)
  },
}))

import { handleUpdate, type TelegramUpdate } from '@/lib/ai-marketing/telegram/approval'
import { photoCallback, photoPrompt, type PhotoAction } from '@/lib/ai-marketing/telegram/photo-card'

const chat = { id: 7, type: 'private' }
const photo = { message_id: 50, photo: [{ file_id: 'f', width: 1280, height: 853 }] }
const send = (extra: Row = {}) => handleUpdate({ message: { ...photo, from: { id: 7 }, chat, ...extra } } as TelegramUpdate)
const press = (action: PhotoAction, key?: string, reply: Row | undefined = photo, type = 'private') =>
  handleUpdate({ callback_query: { id: 'q', data: photoCallback(action, JOB, key), from: { id: 7 }, message: { message_id: 60, chat: { id: 7, type }, reply_to_message: reply } } } as TelegramUpdate)
const log = () => JSON.stringify(h.sent)
const job = () => h.tables.ai_marketing_jobs[0] as Row & { result: Row }
const posts = () => h.tables.share_kit_posts as Row[]
const keyOfCover = () => /\/([0-9a-f]{10})\.jpg$/.exec(String(article().coverImagePath))?.[1]

const jpeg = (width: number, height: number, color = '#2a6') => sharp({ create: { width, height, channels: 3, background: color } }).jpeg().toBuffer()

beforeEach(async () => {
  h.sent = []
  h.uploads = []
  h.allowed = true
  h.file = await jpeg(1280, 853)
  h.tables = {
    content_articles: [{ id: ART, title: 'Tin Hạ Long', status: 'DRAFT', coverImagePath: `/anh-bia/${ART}/ban-tin.jpg`, featuredMediaId: null }],
    ai_marketing_jobs: [],
    share_kit_posts: [
      { id: 's1', ai_job_id: JOB, status: 'draft', image_url: '/cu-1.jpg' },
      { id: 's2', ai_job_id: JOB, status: 'shared', image_url: '/cu-2.jpg' },
    ],
    media_assets: [],
  }
  h.tables.ai_marketing_jobs.push({ id: JOB, website_id: 'w', status: 'ready', article_id: ART, checks: [], result: { slug: 'tin', cover: { note: 'cũ' } }, finished_at: new Date().toISOString(), topic: { title: 'Hạ Long' }, article: { title: 'Tin Hạ Long', status: 'DRAFT', deleted_at: null, cover_image_path: null, featured_media_id: null } })
})

describe('Telegram photo for a draft', () => {
  it('asks whose photo it is, replying to the photo', async () => {
    await send({ reply_to_message: { text: photoPrompt('Tin Hạ Long', JOB), from: { is_bot: true } } })
    expect(log()).toContain('Ảnh của ai?')
    expect(h.sent[0].body.reply_parameters).toEqual({ message_id: 50 })
    expect(h.uploads).toEqual([])
  })

  it('attaches the photo, keeps whose it is, and moves the unposted social posts', async () => {
    await press('own')
    const key = keyOfCover()
    expect(article().coverImagePath).toBe(`/anh-bia/${ART}/${key}.jpg`)
    expect(h.uploads[0].path).toBe(`tin-bai/${ART}/${key}.webp`)
    expect(h.tables.media_assets[0]).toMatchObject({ storage_path: `tin-bai/${ART}/${key}.webp`, source: 'Minh Việt chụp', license_status: 'own', visibility: 'PUBLIC', mime_type: 'image/webp' })
    expect(posts().map((p) => p.image_url)).toEqual([article().coverImagePath, '/cu-2.jpg'])
    expect(job().result.slug).toBe('tin')
    const card = h.sent.find((s) => s.method === 'sendPhoto')!
    expect(JSON.stringify(card)).toMatch(/Đăng ngay.*Về ảnh cũ/)
  })

  it('"Về ảnh cũ" puts the cover and the social posts back', async () => {
    await press('partner')
    await press('restore', keyOfCover())
    expect(article().coverImagePath).toBe(`/anh-bia/${ART}/ban-tin.jpg`)
    expect(posts()[0].image_url).toBe('/cu-1.jpg')
    expect(job().result).toEqual({ slug: 'tin', cover: { note: 'cũ' } })
  })

  it('"Về ảnh cũ" of an older photo changes nothing', async () => {
    await press('own')
    const first = keyOfCover()
    h.file = await jpeg(1280, 853, '#a26')
    await press('own')
    const second = article().coverImagePath
    await press('restore', first)
    expect(article().coverImagePath).toBe(second)
  })

  it('pressing twice stores one photo and can still go back', async () => {
    await press('own')
    await press('own')
    expect(h.tables.media_assets).toHaveLength(1)
    await press('restore', keyOfCover())
    expect(article().coverImagePath).toContain('ban-tin')
  })

  it('a photo from the web is marked for one article, with its credit and a copyright warning', async () => {
    await press('web', undefined, { ...photo, caption: 'Nguồn: Báo Quảng Ninh' })
    expect(h.tables.media_assets[0]).toMatchObject({ license_status: 'web_one_article', credit: 'Báo Quảng Ninh' })
    expect(log()).toContain('chỉ dùng cho đúng bài này')
  })

  it('refuses tiny and unreadable photos without touching the article', async () => {
    h.file = await jpeg(300, 200)
    await press('own')
    h.file = Buffer.from('not a photo')
    await press('own')
    expect(article().coverImagePath).toContain('ban-tin')
    expect(h.uploads).toEqual([])
  })

  it('refuses published articles, strangers and groups', async () => {
    article().status = 'PUBLISHED'
    await press('own')
    article().status = 'DRAFT'
    await press('own', undefined, photo, 'supergroup')
    h.allowed = false
    await press('own')
    await send()
    expect(article().coverImagePath).toContain('ban-tin')
    expect(h.uploads).toEqual([])
  })

  it('without a reply: one waiting draft is taken, several are listed, an album is answered once', async () => {
    await send({ media_group_id: 'g' })
    await send({ media_group_id: 'g', message_id: 51 })
    expect(h.sent).toHaveLength(1)
    expect(log()).toContain('Tin Hạ Long')
    h.sent = []
    h.tables.ai_marketing_jobs.push({ ...job(), id: '2b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b', article: { ...(job().article as Row), title: 'Tin Sa Pa' } })
    await send()
    expect(log()).toMatch(/bài nào.*Tin Sa Pa/)
  })
})
