import { describe, expect, it } from 'vitest'
import { asksForSeats } from '@/lib/group-tours/derive'
import { groupToursSeed } from '@/lib/group-tours/group-tours-seed'
import { ASK_NOTE, tourEntry } from '@/lib/sales-assistant/catalog'
import { needSchema } from '@/lib/sales-assistant/model'
import { askMessage, mustAsk, reminderDue, resultTelegram, taskTelegram } from '@/lib/seat-requests/model'
import { withSeatStatus, type SeatAnswer } from '@/lib/supplier-sheets/seats'

const NOW = Date.parse('2026-12-31T03:00:00Z')
const TODAY = '2026-12-31'
const at = (hours: number) => new Date(NOW + hours * 3_600_000).toISOString()
const base = groupToursSeed.find((t) => !t.recurrence)!
const tour = {
  ...base,
  departures: ['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22', '2027-03-01'].map((departureDate) => ({ departureDate, status: departureDate === '2027-03-01' ? ('FULL' as const) : ('OPEN' as const), priceAdult: 5_000_000 })),
}
const show = (answers: SeatAnswer[], seats: Parameters<typeof withSeatStatus>[1] = [], asking = true) => withSeatStatus(tour, seats, NOW, { asking, answers })
const said = (t: ReturnType<typeof show>) => t.departures.map((d) => ('askSeats' in d && d.askSeats ? 'ASK' : d.status))

describe('web: Liên hệ để biết chỗ', () => {
  it('every date without a known status must be asked; staff words stay', () => {
    expect(said(show([]))).toEqual(['ASK', 'ASK', 'ASK', 'ASK', 'FULL'])
    expect(said(withSeatStatus(tour, [], NOW) as never)).toEqual(['OPEN', 'OPEN', 'OPEN', 'OPEN', 'FULL'])
  })
  it('an answer counts, "còn chỗ" for 24 hours only', () => {
    expect(said(show([
      { date: '2027-02-01', status: 'OPEN', at: at(-1), until: at(23) },
      { date: '2027-02-08', status: 'OPEN', at: at(-30), until: at(-6) },
      { date: '2027-02-15', status: 'FULL', at: at(-300) },
    ]))).toEqual(['OPEN', 'ASK', 'FULL', 'ASK', 'FULL'])
  })
  it('the newer of the table and the answer wins; a table that says nothing is no answer', () => {
    const answers: SeatAnswer[] = [{ date: '2027-02-01', status: 'OPEN', at: at(-2), until: at(22) }, { date: '2027-02-08', status: 'FULL', at: at(-10) }]
    expect(said(show(answers, [
      { date: '2027-02-01', status: 'PAUSED', checkedAt: at(-1) },
      { date: '2027-02-08', status: 'OPEN', checkedAt: at(-12) },
      { date: '2027-02-15', status: undefined, checkedAt: at(-1) },
      { date: '2027-02-22', status: 'LIMITED', checkedAt: at(-1) },
    ]))).toEqual(['FULL', 'FULL', 'ASK', 'LIMITED', 'FULL'])
  })
  it('a lead makes a task only for a date the page could not answer', () => {
    const t = show([{ date: '2027-02-01', status: 'OPEN', at: at(-1), until: at(23) }]) as Parameters<typeof mustAsk>[0]
    expect(['2027-02-01', '2027-02-08', '2027-03-01', '2027-02-09', '2026-01-01'].map((d) => mustAsk(t, d, TODAY))).toEqual([false, true, false, false, false])
    expect([asksForSeats(t, TODAY), asksForSeats(tour, TODAY)]).toEqual([true, false])
  })
  it('daily tours: any running day but the answered ones', () => {
    const daily = withSeatStatus({ ...tour, departures: [], recurrence: { pattern: 'DAILY' as const } }, [], NOW, { asking: true, answers: [{ date: '2027-02-01', status: 'FULL', at: at(-1) }] }) as unknown as Parameters<typeof mustAsk>[0]
    expect(['2027-02-01', '2027-02-02'].map((d) => mustAsk(daily, d, TODAY))).toEqual([false, true])
  })
  it('the sales assistant is told, and never claims a seat', () => {
    const need = needSchema.parse({ dateFrom: '2027-02-08', dateTo: '2027-02-08' })
    const [offer] = tourEntry(show([]) as never).offers(need, TODAY)
    expect([offer.ask, offer.note.startsWith(ASK_NOTE)]).toEqual([true, true])
    expect(tourEntry(tour).offers(need, TODAY)[0].ask).toBeUndefined()
  })
})

describe('việc hỏi chỗ', () => {
  const r = { tourName: 'Đà Lạt <3', tourCode: 'MV_ABC_VN_001', date: '2027-02-06', customers: [{ id: 'a', at: '', guests: '4' }, { id: 'b', at: '', guests: '2 người lớn' }] }
  it('writes the message to the supplier without our code', () => {
    expect(askMessage(r)).toBe('Minh Việt Travel hỏi chỗ tour Đà Lạt <3, khởi hành 06/02/2027, 4 khách + 2 người lớn. Nhờ anh/chị báo giúp: còn bao nhiêu chỗ, giữ được đến khi nào, và Com mỗi khách.')
    expect(askMessage({ ...r, customers: [] })).toContain('khởi hành 06/02/2027. Nhờ')
  })
  it('names the supplier only where it may be known', () => {
    expect(taskTelegram(r, 'NCC · Thử', 'https://x')).toContain('NCC · Thử')
    const sales = taskTelegram(r, undefined, 'https://x', true)
    expect(sales).not.toMatch(/undefined|NCC/)
    expect(sales).toContain('đã hơn 4 giờ')
    expect(sales).toContain('Đà Lạt &lt;3')
  })
  it('tells sales whom to call', () => {
    expect(resultTelegram({ ...r, status: 'OPEN', seatsLeft: 8 }, ['Chị Lan'], 'https://x')).toMatch(/Còn chỗ \(8 chỗ\)[\s\S]*Chị Lan/)
    expect(resultTelegram({ ...r, status: 'FULL' }, [], 'https://x')).toContain('Hết chỗ')
  })
  it('reminds after 4 working hours, counted again from the last time they were asked', () => {
    // Thursday 16:30 in Vietnam: 1 hour that day, 3 more from 8:00 on Friday.
    const createdAt = '2026-12-31T09:30:00Z'
    expect([reminderDue({ createdAt }, new Date('2027-01-01T03:59:00Z')), reminderDue({ createdAt }, new Date('2027-01-01T04:01:00Z'))]).toEqual([false, true])
    expect(reminderDue({ createdAt, askedAt: '2027-01-01T03:00:00Z' }, new Date('2027-01-01T04:01:00Z'))).toBe(false)
  })
})
