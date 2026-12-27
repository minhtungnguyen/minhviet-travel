import { describe, expect, it } from 'vitest'
import { waitingMessages } from '@/lib/supplier-sheets/messages'
import type { SheetProgram } from '@/lib/supplier-sheets/model'
import { approvedDepartures, nextKept, pricesFor, reviewTour, type Approval, type ReviewTour } from '@/lib/supplier-sheets/review'

const TODAY = '2026-12-28'
const web = (departureDate: string, priceAdult?: number, more = {}) => ({ departureDate, returnDate: undefined, priceAdult, priceChild: priceAdult && priceAdult * 0.9, priceInfant: 1_500_000, status: 'OPEN' as const, ...more })
const tour: ReviewTour = {
  name: 'Tour Bắc Kinh Thượng Hải',
  departures: [web('2027-01-05', 10_000_000), web('2027-02-06', 13_000_000, { returnDate: '2027-02-10', note: 'Mùng 1 Tết', singleSupplement: 2_000_000 }), web('2027-02-20', 10_000_000), web('2027-02-27', 10_000_000, { status: 'CANCELLED' })],
}
const program = (departures: SheetProgram['departures'], name = 'BẮC KINH - THƯỢNG HẢI'): SheetProgram => ({ key: 'k', name, links: [], departures })
const table = program([{ date: '2027-01-05', price: 10_000_000 }, { date: '2027-02-06', price: 12_000_000 }, { date: '2027-02-08', price: 14_000_000 }, { date: '2027-02-27', price: 9_000_000 }, { date: '2027-03-06' }])

describe('chờ duyệt lên web', () => {
  it('tells new dates, other prices and dropped dates from the website, never from yesterday', () => {
    const r = reviewTour(tour, table, {}, TODAY)
    expect(r.rows.map((x) => [x.date, x.kind, x.web, x.sheet])).toEqual([
      ['2027-02-06', 'PRICE', 13_000_000, 12_000_000],
      ['2027-02-08', 'NEW', undefined, 14_000_000],
      ['2027-02-20', 'GONE', 10_000_000, undefined],
    ])
    expect([r.unpriced, r.doubt]).toEqual([1, undefined])
  })
  it('a percentage follows the adult price, a fixed amount stays', () => {
    expect(pricesFor(12_000_000, { adult: 13_000_000, child: 11_700_000, infant: 1_500_000 })).toEqual({ adult: 12_000_000, child: 10_800_000, infant: 1_500_000 })
    expect(pricesFor(12_000_000, {})).toEqual({ adult: 12_000_000, child: undefined, infant: undefined })
  })
  it('a wrong programme offers nothing to approve', () => {
    expect(reviewTour(tour, program(table.departures, 'NHẬT BẢN'), {}, TODAY)).toMatchObject({ rows: [], doubt: expect.stringContaining('nối nhầm') })
    expect(reviewTour(tour, undefined, {}, TODAY).doubt).toContain('Không còn thấy')
  })
  it('an empty programme does not take every date off, a price far off is marked', () => {
    expect(reviewTour(tour, program([]), {}, TODAY).rows).toEqual([])
    expect(reviewTour(tour, program([{ date: '2027-01-05', price: 1_000_000 }]), {}, TODAY).rows[0].far).toBe(true)
  })
  it('35.900.000 sold as 35.990.000 is rounding, still a row to decide on', () => {
    const [r] = reviewTour({ ...tour, departures: [web('2027-01-05', 35_990_000)] }, program([{ date: '2027-01-05', price: 35_900_000 }]), {}, TODAY).rows
    expect([r.kind, r.near, r.far]).toEqual(['PRICE', true, false])
  })
  it('kept rows stay quiet until the table says something else', () => {
    const rows = reviewTour(tour, table, {}, TODAY).rows
    const kept = nextKept({ '2026-12-01': 1 }, rows, [], TODAY)
    expect(kept).toEqual({ '2027-02-06': 12_000_000, '2027-02-08': 14_000_000, '2027-02-20': 'GONE' })
    expect(reviewTour(tour, table, kept, TODAY).rows).toEqual([])
    const later = program(table.departures.map((d) => (d.date === '2027-02-06' ? { ...d, price: 11_000_000 } : d)))
    expect(reviewTour(tour, later, kept, TODAY).rows.map((r) => r.date)).toEqual(['2027-02-06'])
  })
  it('writes only the price, copies a new date from the nearest one, and stops selling a dropped one', () => {
    const approvals: Approval[] = reviewTour(tour, table, {}, TODAY).rows.map((r) => ({ ...r, prices: r.suggested }))
    const [price, fresh, gone] = approvedDepartures(tour, approvals)
    expect(price).toMatchObject({ priceAdult: 12_000_000, priceChild: 10_800_000, note: 'Mùng 1 Tết', returnDate: '2027-02-10' })
    expect(fresh).toMatchObject({ departureDate: '2027-02-08', returnDate: '2027-02-12', priceAdult: 14_000_000, singleSupplement: 2_000_000, status: 'OPEN' })
    expect(fresh.note).toBeUndefined()
    expect(gone).toMatchObject({ departureDate: '2027-02-20', status: 'CANCELLED', priceAdult: 10_000_000 })
    // Staff rounded the price: that is a decision too.
    expect(nextKept({}, [], [{ ...approvals[0], prices: { adult: 12_490_000 } }], TODAY)).toEqual({ '2027-02-06': 12_000_000 })
  })
  it('the morning message counts, and is silent when all is done', () => {
    const { rows } = reviewTour(tour, table, {}, TODAY)
    expect(waitingMessages([{ name: 'A <b>', rows }, { name: 'B', rows: [] }], 'https://x.vn').join('\n')).toMatch(/1 tour[\s\S]*A &lt;b&gt;<\/b>: 1 ngày mới, 1 ngày lệch giá, 1 ngày họ đã bỏ/)
    expect(waitingMessages([{ name: 'B', rows: [] }], 'https://x.vn')).toEqual([])
  })
})
