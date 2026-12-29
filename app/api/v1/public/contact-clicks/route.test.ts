import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ inserts: [] as Record<string, unknown>[], errors: [] as ({ code: string; message: string } | null)[] }))
vi.mock('@/shared/supabase/admin-client', () => ({ getAdminSupabaseClient: () => ({ from: () => ({ insert: async (row: Record<string, unknown>) => (h.inserts.push(row), { error: h.errors.shift() ?? null }) }) }) }))
vi.mock('@/shared/env', () => ({ getLeadDatabaseEnv: () => ({ websiteId: 'w' }) }))
vi.mock('@/lib/product-tags/record', () => ({ recordProductEngagement: async () => {}, requestFacts: () => ({}) }))
vi.mock('@/lib/security/client-ip', () => ({ getClientIp: () => '' }))

import { POST } from '@/app/api/v1/public/contact-clicks/route'

const press = (body: object) => POST(new Request('https://x.vn', { method: 'POST', body: JSON.stringify({ channel: 'zalo', pagePath: '/a', ...body }) }))

describe('contact clicks', () => {
  beforeEach(() => {
    h.inserts = []
    h.errors = []
  })
  it('records the campaign and the post', async () => {
    expect((await press({ source: 'facebook', campaign: 'tet-2027', content: 'HQ47' })).status).toBe(204)
    expect(h.inserts).toMatchObject([{ channel: 'zalo', utm_source: 'facebook', utm_medium: null, utm_campaign: 'tet-2027', utm_content: 'HQ47' }])
  })
  it('still counts the press before migration 0075', async () => {
    h.errors = [{ code: 'PGRST204', message: 'utm_campaign' }]
    await press({ campaign: 'tet-2027' })
    expect(h.inserts).toHaveLength(2)
    expect(h.inserts[1]).not.toHaveProperty('utm_campaign')
  })
})
