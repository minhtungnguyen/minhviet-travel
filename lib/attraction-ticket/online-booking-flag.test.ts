import { afterEach, describe, expect, it } from 'vitest'
import { assertAttractionOnlineBookingEnabled, isAttractionOnlineBookingEnabled } from '@/lib/attraction-ticket/online-booking-flag'

describe('attraction online booking flag (B-05)', () => {
  const original = process.env.ATTRACTION_TICKET_ONLINE_BOOKING
  afterEach(() => {
    if (original === undefined) delete process.env.ATTRACTION_TICKET_ONLINE_BOOKING
    else process.env.ATTRACTION_TICKET_ONLINE_BOOKING = original
  })

  it('is closed by default', () => {
    delete process.env.ATTRACTION_TICKET_ONLINE_BOOKING
    expect(isAttractionOnlineBookingEnabled()).toBe(false)
    expect(() => assertAttractionOnlineBookingEnabled()).toThrow(/not found/)
  })

  it('opens only on the exact value true', () => {
    process.env.ATTRACTION_TICKET_ONLINE_BOOKING = '1'
    expect(isAttractionOnlineBookingEnabled()).toBe(false)
    process.env.ATTRACTION_TICKET_ONLINE_BOOKING = 'true'
    expect(() => assertAttractionOnlineBookingEnabled()).not.toThrow()
  })
})
