import { describe, expect, it } from 'vitest'
import { reviewTour } from '@/lib/supplier-sheets/review'
import { droppedDates } from '@/lib/supplier-sheets/seats'
import { docHtmlToText, parseTextList, readDateLine } from '@/lib/supplier-sheets/text-list'

// A fake list; only the way of writing copies the supplier.
const TODAY = '2026-12-31'
const ID = 'FAKEfakeFAKEfakeFAKE1234'
const HTML = `<html><head><style>p{}</style></head><body>
<p>☘ ĐÀ LẠT - NHA TRANG 4N3Đ BAY AB</p>
<p>🚩 Tháng 1: 20, 25 👉 5.990k</p>
<p>🚩 Tháng 2 (Tết âm): 04/02 (28 Tết), 10/02 👉 8.990k</p>
<p>⚡ <a href="https://www.google.com/url?q=https://docs.google.com/document/d/${ID}/edit&amp;sa=D">Link chương trình</a></p>
<p>☘ HUẾ - ĐÀ NẴNG 3N2Đ</p>
<p>🚩 Tháng 3: 12, 19 👉 4.500k</p>
<p>🚩 09, 10 Tết 👉 6.990k</p>
<p>SẢN PHẨM DỪNG BÁN</p>
<p>☘ CÔN ĐẢO - VŨNG TÀU 3N2Đ</p>
<p>🚩 Tháng 3: 05 👉 3.900k</p>
</body></html>`
const read = (html = HTML) => {
  const r = parseTextList(docHtmlToText(html), TODAY)
  if (!r.ok) throw new Error(r.error)
  return r.programs
}
const dates = (line: string) => readDateLine(line, new Set(), TODAY).departures.map((d) => [d.date, d.price])

describe('danh sách chữ', () => {
  it('reads names, dates, prices, links and notes, with the line they came from', () => {
    const [a] = read()
    expect(a.name).toContain('ĐÀ LẠT - NHA TRANG')
    expect(a.departures.map((d) => [d.date, d.price])).toEqual([['2027-01-20', 5_990_000], ['2027-01-25', 5_990_000], ['2027-02-04', 8_990_000], ['2027-02-10', 8_990_000]])
    expect(a.departures[2]).toMatchObject({ dayNote: '28 Tết' })
    expect(a.departures[0].line).toContain('Tháng 1: 20, 25')
    expect(a.links[0]).toContain(ID)
    expect(a.doubts).toBeUndefined()
  })
  it('a line without a month is never guessed', () => {
    const b = read()[1]
    expect(b.departures.filter((d) => !d.check).map((d) => d.date)).toEqual(['2027-03-12', '2027-03-19'])
    expect(b.doubts?.join()).toContain('09, 10 Tết')
  })
  it('knows what is no longer sold', () => {
    expect(read().map((p) => Boolean(p.stopped))).toEqual([false, false, true])
  })
  it('January read in December is next year, a list in another shape is an error', () => {
    expect(dates('🚩 Tháng 1: 05 👉 1.000k')).toEqual([['2027-01-05', 1_000_000]])
    expect(parseTextList('Xin chào\nBảng giá mới sẽ gửi sau', TODAY).ok).toBe(false)
  })
})

describe('ngày họ bỏ khỏi danh sách', () => {
  const tour = { departures: [{ departureDate: '2027-01-20', status: 'OPEN' }, { departureDate: '2027-01-27', status: 'OPEN' }, { departureDate: '2027-02-20', status: 'OPEN' }], kept: { '2027-02-20': 'GONE' as const } }
  it('closes them on the website until staff decide, except dates kept on purpose', () => {
    expect(droppedDates(read()[0], tour, TODAY, 'now').map((s) => [s.date, s.status])).toEqual([['2027-01-27', 'PAUSED']])
  })
  it('an unclear line closes nothing', () => {
    expect(droppedDates(read()[1], tour, TODAY, 'now')).toEqual([])
  })
  it('a stopped programme closes every date, a doubtful date is not offered', () => {
    expect(droppedDates(read()[2], { ...tour, kept: {} }, TODAY, 'now')).toHaveLength(3)
    const web = { name: 'Tour Huế Đà Nẵng', departures: [{ departureDate: '2027-03-12', priceAdult: 4_500_000, status: 'OPEN' as const }] }
    const program = { ...read()[1], departures: [...read()[1].departures, { date: '2027-04-01', price: 1, check: 'hai giá' }] }
    expect(reviewTour(web, program, {}, TODAY).rows.map((r) => r.date)).toEqual(['2027-03-19'])
  })
})
