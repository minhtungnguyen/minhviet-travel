import { describe, expect, it } from 'vitest'
import { deliverToChannels, type DeliveryChannel } from '@/lib/leads/deliver'

const ok = (name: string): DeliveryChannel<unknown> => ({ name, deliver: async () => {} })
const fail = (name: string): DeliveryChannel<unknown> => ({
  name,
  deliver: async () => {
    throw new Error(`${name} down`)
  },
})

describe('deliverToChannels', () => {
  it('reports not_configured when there is no channel (never a fake success)', async () => {
    expect(await deliverToChannels([], {})).toEqual({ status: 'not_configured' })
  })

  it('is delivered when at least one channel succeeds, and still reports the failed ones', async () => {
    expect(await deliverToChannels([fail('webhook'), ok('database')], {})).toEqual({
      status: 'delivered',
      delivered: ['database'],
      failed: [{ channel: 'webhook', error: 'webhook down' }],
    })
  })

  it('fails when every channel fails', async () => {
    const result = await deliverToChannels([fail('webhook'), fail('database')], {})
    expect(result.status).toBe('failed')
  })
})
