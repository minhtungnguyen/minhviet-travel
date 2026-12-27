import { beforeEach, describe, expect, it, vi } from 'vitest'

const USER = '0b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
const h = vi.hoisted(() => ({ row: null as Record<string, unknown> | null, sent: [] as number[], permissions: ['group_tour.cost.update'] }))
vi.mock('server-only', () => ({}))
vi.mock('@/shared/env', () => ({ getLeadDatabaseEnv: () => ({ websiteId: 'web' }) }))
vi.mock('@/shared/auth/load-actor', () => ({ loadActor: async () => ({ userId: 'u', organizationId: 'org', permissions: new Set(h.permissions) }) }))
vi.mock('@/modules/audit/application/audit.service', () => ({ recordAuditLog: async () => undefined }))
vi.mock('@/lib/ai-marketing/telegram/bot', () => ({ telegramBotToken: () => 'test-token', sendHtml: async (chat: number) => void h.sent.push(chat) }))
vi.mock('@/shared/supabase/admin-client', () => ({
  getAdminSupabaseClient: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq']) q[m] = () => q
      q.maybeSingle = async () => ({ data: table === 'setting_definitions' ? { id: 'def' } : h.row, error: null })
      q.upsert = async (row: Record<string, unknown>) => ((h.row = row), { error: null })
      return q
    },
  }),
}))

import { makeStartCode } from '@/lib/ai-marketing/telegram/card'
import { GROUP_CODE, handleGroupUpdate, linkedGroup } from '@/lib/supplier-sheets/telegram-group'

const say = (text: string, chat = { id: -100, type: 'group', title: 'Nhắc lịch nhà cung cấp' }) => handleGroupUpdate({ message: { text, from: { id: 1 }, chat } })
const code = (purpose = GROUP_CODE) => makeStartCode('test-token', USER, Date.now(), purpose)

describe('nối nhóm Telegram nhắc lịch', () => {
  beforeEach(() => {
    h.row = null
    h.sent = []
    h.permissions = ['group_tour.cost.update']
  })
  it('links the group the bot was added to with our code', async () => {
    expect(await say(`/start@MinhVietBot ${code()}`)).toBe(true)
    expect(await linkedGroup('web')).toEqual({ chatId: -100, title: 'Nhắc lịch nhà cung cấp' })
    expect(h.sent).toEqual([-100])
  })
  it('ignores chatter, foreign codes and people without the cost permission', async () => {
    await say('chào cả nhà')
    await say(`/start ${code('start')}`)
    h.permissions = []
    await say(`/start ${code()}`)
    expect(h.row).toBeNull()
    expect(h.sent).toEqual([])
  })
  it('leaves private chats to the approval bot', async () => {
    expect(await say(`/start ${code()}`, { id: 7, type: 'private', title: '' })).toBe(false)
  })
  it('refuses a row edited by hand and follows a group that got a new number', async () => {
    await say(`/start ${code()}`)
    await handleGroupUpdate({ message: { chat: { id: -100, type: 'group' }, migrate_to_chat_id: -100200 } })
    expect((await linkedGroup('web'))?.chatId).toBe(-100200)
    h.row = { value: { ...(h.row!.value as object), chatId: -999 } }
    expect(await linkedGroup('web')).toBeNull()
  })
})
