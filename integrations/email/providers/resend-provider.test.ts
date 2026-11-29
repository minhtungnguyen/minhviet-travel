import { afterEach, describe, expect, it, vi } from 'vitest'
import { ResendEmailProvider } from '@/integrations/email/providers/resend-provider'

describe('ResendEmailProvider', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sends to every comma-separated recipient with reply-to', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const result = await new ResendEmailProvider('re_key', 'MV <a@b.com>').send({
      to: 'minhvietbooking@gmail.com, sale@example.com',
      subject: 'S',
      html: '<p>x</p>',
      replyTo: 'khach@example.com',
    })
    expect(result.providerMessageId).toBe('msg_1')
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toMatchObject({
      to: ['minhvietbooking@gmail.com', 'sale@example.com'],
      reply_to: 'khach@example.com',
    })
  })

  it('throws on a non-2xx response so the lead is not reported as delivered', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('invalid from', { status: 422 })))
    await expect(new ResendEmailProvider('k', 'f').send({ to: 'a@b.com', subject: 's', html: 'h' })).rejects.toThrow(/422/)
  })
})
