import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const OWNER = '0b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
const STAFF = '1b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
const h = vi.hoisted(() => ({ token: 'test-token' as string | null, rows: [] as unknown[], actors: {} as Record<string, { roles: string[]; permissions: Set<string> }>, handled: 0 }))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/ai-marketing/telegram/bot', () => ({ telegramBotToken: () => h.token }))
vi.mock('@/lib/ai-marketing/telegram/approval', () => ({ handleUpdate: async () => void h.handled++ }))
vi.mock('@/shared/auth/load-actor', () => ({
  loadActor: async (_c: unknown, id: string) => {
    if (!h.actors[id]) throw new Error('ACCOUNT_DISABLED')
    return h.actors[id]
  },
}))
vi.mock('@/shared/supabase/admin-client', () => ({
  getAdminSupabaseClient: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq']) q[m] = () => q
      q.maybeSingle = async () => ({ data: { id: 'def' }, error: null })
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: table === 'setting_values' ? h.rows : [], error: null }).then(ok)
      return q
    },
  }),
}))

import { POST } from '@/app/api/telegram/webhook/route'
import { actorOfTelegram, approverChats } from '@/lib/ai-marketing/telegram/links'
import { linkSeal, webhookSecret } from '@/lib/ai-marketing/telegram/card'

const admin = () => ({ roles: ['SUPER_ADMIN'], permissions: new Set(['content.article.publish']) })
const row = (userId: string, telegramId: number, seal = linkSeal('test-token', userId, telegramId)) => ({ scope_resource_id: userId, value: { telegramId, seal } })
const post = (secret?: string, body = '{}') =>
  POST(new Request('https://x/api/telegram/webhook', { method: 'POST', body, headers: secret === undefined ? {} : { 'x-telegram-bot-api-secret-token': secret } }) as NextRequest)

beforeEach(() => {
  h.token = 'test-token'
  h.handled = 0
  h.actors = { [OWNER]: admin() }
  h.rows = [row(OWNER, 7)]
})

describe('Telegram webhook security', () => {
  it('refuses calls without the exact secret and never runs them', async () => {
    for (const s of [undefined, '', 'wrong', webhookSecret('other-token')]) expect((await post(s)).status).toBe(401)
    h.token = null
    expect((await post(webhookSecret('test-token'))).status).toBe(503)
    expect(h.handled).toBe(0)
  })

  it('accepts Telegram, and answers 200 to a broken body so it is not repeated', async () => {
    expect((await post(webhookSecret('test-token'))).status).toBe(200)
    expect(h.handled).toBe(1)
    expect((await post(webhookSecret('test-token'), 'not json')).status).toBe(200)
    expect(h.handled).toBe(1)
  })
})

describe('Telegram account links', () => {
  it('knows the linked approver only', async () => {
    expect(await actorOfTelegram(7)).not.toBeNull()
    expect(await actorOfTelegram(8)).toBeNull()
  })

  it('ignores rows edited by hand in the settings table', async () => {
    // Another Telegram id under the owner, reusing the owner's seal; and a made-up seal.
    h.rows = [row(OWNER, 8, linkSeal('test-token', OWNER, 7)), row(OWNER, 9, 'x'), { scope_resource_id: OWNER, value: null }]
    expect(await actorOfTelegram(8)).toBeNull()
    expect(await actorOfTelegram(9)).toBeNull()
    expect(await approverChats()).toEqual([])
  })

  it('stops working as soon as the role, the permission or the account is taken away', async () => {
    h.actors[OWNER] = { roles: ['MARKETING'], permissions: new Set(['content.article.publish']) }
    expect(await actorOfTelegram(7)).toBeNull()
    h.actors[OWNER] = { roles: ['SUPER_ADMIN'], permissions: new Set() }
    expect(await actorOfTelegram(7)).toBeNull()
    h.actors = {}
    expect(await actorOfTelegram(7)).toBeNull()
    expect(await approverChats()).toEqual([])
  })

  it('sends drafts to current approvers only', async () => {
    h.actors[STAFF] = { roles: ['CONTENT_EDITOR'], permissions: new Set(['content.article.publish']) }
    h.rows = [row(OWNER, 7), row(STAFF, 8)]
    expect(await approverChats()).toEqual([7])
  })
})
