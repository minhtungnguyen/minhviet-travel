import { describe, expect, it } from 'vitest'
import { parseSupplierSheets } from '@/lib/supplier-sheets/parse'
import type { SheetProgram } from '@/lib/supplier-sheets/model'
import { doubtfulLink, followedProgram, followLinks, linkedProgram, mergeSeats, readSeats, rowSeats, seatRows, suggestPrograms, withSeatStatus, type TourSheetLink } from '@/lib/supplier-sheets/seats'

// Fake suppliers and tours; the wording copies the ways suppliers really write seats.
const TODAY = '2026-12-28'
const NOW = Date.parse('2026-12-28T01:00:00Z')

describe('đọc ô số chỗ', () => {
  const say = (raw: string, cell: 'seats' | 'state' | 'date' = 'seats') => {
    const s = readSeats(raw, cell)
    return s && [s.status, s.total, s.left]
  }
  it('sold/total gives what is left', () => {
    expect(say('10/25')).toEqual(['OPEN', 25, 15])
    expect(say('22/25')).toEqual(['LIMITED', 25, 3])
    expect(say('26/26')).toEqual(['FULL', 26, 0])
    expect(say('31/30')).toEqual(['FULL', 30, 0])
  })
  it('0/42 and 1/26 are the untouched start of a list: open, but nobody counted', () => {
    expect(say('0/42')).toEqual(['OPEN', 42, undefined])
    expect(say('1/26')).toEqual(['OPEN', 26, undefined])
  })
  it('the size of the group is never "seats left"', () => {
    expect(say('50/chuyến')).toEqual([undefined, 50, undefined])
    expect(say('25')).toEqual([undefined, 25, undefined])
    expect(say('25 chỗ')).toEqual([undefined, 25, undefined])
  })
  it('a bare number under "CÒN NHẬN" is what is left', () => {
    expect(say('14', 'state')).toEqual(['OPEN', undefined, 14])
    expect(say('4', 'state')).toEqual(['LIMITED', undefined, 4])
  })
  it('reads the words', () => {
    expect(say('FULL')?.[0]).toBe('FULL')
    expect(say('TẠM FULL', 'state')?.[0]).toBe('PAUSED')
    expect(say('Hết chỗ')?.[0]).toBe('FULL')
    expect(say('HỦY CHUYẾN')?.[0]).toBe('FULL')
    expect(say('CÒN NHẬN KHÁCH', 'state')?.[0]).toBe('OPEN')
    expect(say('Còn nhận 6 khách')).toEqual(['OPEN', undefined, 6])
    expect(say('sắp full')?.[0]).toBe('LIMITED')
    expect(say('hỏi OP')).toBeUndefined()
    expect(say('')).toBeUndefined()
  })
  it('in the date cell only words count, a date is not 28 sold of 9', () => {
    expect(say('31 (Tết Dương) (CÒN 1 CHỖ)', 'date')).toEqual(['LIMITED', undefined, 1])
    expect(say('15/12 - 21/12 (FULL)', 'date')?.[0]).toBe('FULL')
    expect(say('05 (còn 32s)', 'date')).toEqual(['OPEN', undefined, 32])
    expect(say('28/9', 'date')).toBeUndefined()
    expect(say('16, 23', 'date')).toBeUndefined()
  })
  it('FULL beside a total wins, the total stays', () => {
    expect(mergeSeats(readSeats('25', 'seats'), readSeats('FULL', 'state'))).toEqual({ status: 'FULL', total: 25, left: undefined, text: '25 · FULL' })
    expect(mergeSeats(readSeats('25', 'seats'), readSeats('CÒN NHẬN KHÁCH', 'state'))).toMatchObject({ status: 'OPEN', total: 25 })
    expect(mergeSeats(undefined, undefined)).toBeUndefined()
  })
  it('several dates in one row share a word, never a count', () => {
    const row = (seats: string, days: number) => rowSeats({ seats, state: '', date: '' }, days).map((s) => s && [s.status, s.total, s.left])
    expect(row('FULL', 2)).toEqual([['FULL', undefined, undefined], ['FULL', undefined, undefined]])
    expect(row('10/25', 2)).toEqual([[undefined, 25, undefined], [undefined, 25, undefined]])
    expect(row('10/25\nFULL', 2)).toEqual([['OPEN', 25, 15], ['FULL', undefined, undefined]])
  })
})

const table = (head: string[], ...rows: string[][]) => {
  const r = parseSupplierSheets([{ name: 'T', rows: [head, ...rows], links: [] }], TODAY)
  if (!r.ok) throw new Error(r.error)
  return r.programs
}

describe('số chỗ trong bảng', () => {
  it('stands with its date, and a table without the column says nothing', () => {
    const [p] = table(['HÀNH TRÌNH', 'KHỞI HÀNH', 'GIÁ TOUR', 'SỐ CHỖ', 'GIỮ CHỖ'], ['TUYẾN A', '13/01/2027', '9.990.000', '20/25', '3'], ['TUYẾN A', '20/01/2027', '9.990.000', 'FULL', ''])
    expect(p.departures.map((d) => d.seats?.status)).toEqual(['LIMITED', 'FULL'])
    expect(p.departures[0].seats).toMatchObject({ total: 25, left: 5 })
    const [q] = table(['HÀNH TRÌNH', 'NGÀY KH', 'GIÁ'], ['TUYẾN B', '13/01/2027', '1.000.000'])
    expect('seats' in q.departures[0]).toBe(false)
  })
  it('knows SL and TÌNH TRẠNG CHỖ', () => {
    const [p] = table(['HÀNH TRÌNH', 'NGÀY KH', 'GIÁ TOUR', 'SL', 'TÌNH TRẠNG CHỖ'], ['TUYẾN A', '13/01/2027', '9.990.000', '25', 'TẠM FULL'])
    expect(p.departures[0].seats).toMatchObject({ status: 'PAUSED', total: 25 })
  })
})

const program = (key: string, name: string, dates: string[], tab?: string, links: string[] = []): SheetProgram => ({ key, name, tab, links, departures: dates.map((date) => ({ date, seats: { status: 'FULL', text: 'FULL' } })) })
const link: TourSheetLink = { tourId: 't', priceSheetId: 's', programKey: 'a #2', programName: 'A' }

describe('nối tour với chương trình', () => {
  it('follows the row when rows above it go or the name changes', () => {
    const before = [program('a', 'A', ['2027-01-01']), program('a #2', 'A', ['2027-03-01', '2027-03-08'])]
    const after = [program('a', 'A', ['2027-03-01', '2027-03-08'])]
    expect(followLinks([link], before, after)[0].programKey).toBe('a')
    const doc = ['https://docs.google.com/document/d/X/edit']
    expect(followLinks([{ ...link, programKey: 'a' }], [program('a', 'A', ['2027-01-01'], undefined, doc)], [program('b', 'B', ['2027-01-01'], undefined, doc)])[0]).toMatchObject({ programKey: 'b', programName: 'B' })
  })
  it('never slides to a programme of the same name in another tab', () => {
    expect(linkedProgram({ programKey: 'a', programTab: '2026' }, [program('a', 'A', [], '2027')])).toBeUndefined()
    expect(followLinks([link], undefined, [])).toEqual([link])
  })
  it('a programme that is gone leaves nothing behind', () => {
    expect(seatRows(undefined, TODAY, 'x')).toEqual([])
    expect(seatRows(program('a', 'A', ['2026-12-01', '2027-01-01']), TODAY, 'x').map((r) => r.date)).toEqual(['2027-01-01'])
  })
  it('suggests the programme with the same places and dates first', () => {
    const list = [program('1', 'BẮC KINH - THƯỢNG HẢI', ['2027-01-01']), program('2', 'BẮC KINH - THƯỢNG HẢI', ['2027-02-01', '2027-02-08']), program('3', 'PHÚ QUỐC', ['2027-02-01'])]
    const found = suggestPrograms({ name: 'Tour Bắc Kinh Thượng Hải 5N4Đ', dates: ['2027-02-01', '2027-02-08'] }, list, TODAY)
    expect(found.map((f) => [f.program.key, f.sameDates])).toEqual([['2', 2], ['1', 0]])
  })
})

describe('một tour theo nhiều dòng', () => {
  const many: TourSheetLink = { ...link, programKey: 'a', also: [{ programKey: 'b', programName: 'B' }, { programKey: 'x', programName: 'X' }] }
  it('reads the rows as one programme, dates in order, rows that are gone left out', () => {
    const rows = [program('a', 'A', ['2027-03-01']), program('b', 'B', ['2027-01-01', '2027-03-01']), program('c', 'C', ['2027-02-01'])]
    expect(followedProgram(many, rows)).toMatchObject({ key: 'a', departures: [{ date: '2027-01-01' }, { date: '2027-03-01' }] })
    expect(followedProgram(many, rows.slice(1))?.key).toBe('b')
    expect(followedProgram(many, [])).toBeUndefined()
  })
  it('on a date two rows share, the first with a price counts', () => {
    const at = (key: string, price?: number): SheetProgram => ({ key, name: key, links: [], departures: [{ date: '2027-01-01', price }] })
    expect(followedProgram(many, [at('a'), at('b', 5), at('x', 6)])?.departures).toEqual([{ date: '2027-01-01', price: 5 }])
    expect(followedProgram(many, [at('a', 4), at('b', 5)])?.departures[0].price).toBe(4)
  })
  it('every row is followed when the table moves; two rows joined into one stay once', () => {
    const doc = (id: string) => [`https://docs.google.com/document/d/${id}/edit`]
    const before = [program('a', 'A', ['2027-01-01'], undefined, doc('A')), program('b', 'B', ['2027-02-01'], undefined, doc('B'))]
    const two = { ...many, also: [{ programKey: 'b', programName: 'B' }] }
    expect(followLinks([two], before, [before[0], program('b2', 'B2', ['2027-02-01'], undefined, doc('B'))])[0].also).toEqual([{ programKey: 'b2', programTab: undefined, programName: 'B2' }])
    expect(followLinks([{ ...two, also: [{ programKey: 'a', programName: 'A' }] }], before, before)[0].also).toEqual([])
  })
})

describe('nối nhầm chương trình', () => {
  const tour = { name: 'Dubai – Abu Dhabi 6N5Đ: bay thẳng', dates: ['2027-02-04'] }
  const japan = program('1', 'NHẬT BẢN 6N5Đ BAY NGÀY', ['2027-02-04'])
  const dubai = program('2', 'DUBAI & ABU DHABI', ['2027-02-04'])
  it('length and "bay" are no reason to suggest another country', () => {
    expect(suggestPrograms(tour, [japan, dubai], TODAY).map((s) => s.program.key)).toEqual(['2'])
  })
  it('warns about another name or no date in common', () => {
    expect(doubtfulLink(tour, japan, TODAY)).toContain('nối nhầm')
    expect(doubtfulLink(tour, program('3', 'DUBAI', ['2027-03-04']), TODAY)).toContain('Chưa trùng ngày')
    expect(doubtfulLink(tour, dubai, TODAY)).toBeUndefined()
  })
})

describe('web chỉ ghi tình trạng', () => {
  const tour = { departures: [
    { departureDate: '2027-01-01', status: 'OPEN' as const, seatsTotal: 25, seatsAvailable: 20 },
    { departureDate: '2027-01-08', status: 'OPEN' as const },
    { departureDate: '2027-01-15', status: 'LIMITED' as const },
    { departureDate: '2027-01-22', status: 'OPEN' as const, seatsAvailable: 3 },
  ] }
  const told = (checkedAt: string) => tour.departures.map((d) => ({ date: d.departureDate, status: 'PAUSED' as const, checkedAt }))
  it('staff first, then the supplier; numbers never leave', () => {
    const out = withSeatStatus(tour, told('2026-12-27T00:00:00Z'), NOW).departures
    expect(out.map((d) => d.status)).toEqual(['OPEN', 'FULL', 'LIMITED', 'LIMITED'])
    expect(JSON.stringify(out)).not.toMatch(/seats/)
  })
  it('an old reading counts for nothing', () => {
    expect(withSeatStatus(tour, told('2026-12-25T00:00:00Z'), NOW).departures[1].status).toBe('OPEN')
  })
})
