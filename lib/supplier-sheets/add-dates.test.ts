import { describe, expect, it } from 'vitest'
import { addTargets, pickDates, rowDays } from '@/lib/supplier-sheets/add-dates'
import type { SheetProgram } from '@/lib/supplier-sheets/model'
import { followedProgram } from '@/lib/supplier-sheets/seats'
import { reviewTour } from '@/lib/supplier-sheets/review'
import type { DatesTarget } from '@/lib/supplier-sheets/store'

// Fake supplier rows and tours.
const TODAY = '2026-12-28'
const row = (key: string, dates: [string, number?][], more: Partial<SheetProgram> = {}): SheetProgram => ({ key, name: 'BẮC KINH - THƯỢNG HẢI', duration: '5N4Đ', links: [], departures: dates.map(([date, price]) => ({ date, price })), ...more })
const tour = (id: string, name: string, more: Partial<DatesTarget> = {}): DatesTarget => ({ id, name, status: 'PUBLISHED', days: 5, dates: [], ...more })

describe('thêm ngày vào tour đã có', () => {
  it('reads the number of days', () => {
    expect([rowDays({ section: 'CUNG ĐƯỜNG VÀNG (06 NGÀY 05 ĐÊM)' }), rowDays({ remark: 'OSAKA - TOKYO · 6 Ngày 5 Đêm - Bay thẳng' }), rowDays({ section: 'HÀN QUỐC 2026 - MÙA HÈ' })]).toEqual([6, 6, undefined])
    expect([rowDays({ duration: '6N5Đ' }), rowDays({ duration: '6 ngày 5 đêm' }), rowDays({ duration: 'hỏi' }), rowDays({})]).toEqual([6, 6, undefined, undefined])
  })
  it('offers tours to the same places with the same length, and only the dates they lack', () => {
    const tours = [tour('t1', 'Tour Bắc Kinh Thượng Hải', { dates: ['2027-01-05'] }), tour('t2', 'Tour Bắc Kinh Thượng Hải dài ngày', { days: 7 }), tour('t3', 'Tour Dubai Abu Dhabi')]
    const found = addTargets(row('a', [['2027-01-05', 10], ['2027-02-06', 12], ['2027-03-06'], ['2026-12-01', 9]]), 's', tours, [], [], TODAY)
    expect(found.map((t) => [t.tour.id, t.newDates])).toEqual([['t1', ['2027-02-06']]])
  })
  it('never offers a tour that visits the places in another order', () => {
    const tours = [tour('t1', 'Nhật Bản 5N4Đ: Osaka – Kyoto – Nagoya – Núi Phú Sĩ – Tokyo'), tour('t2', 'Nhật Bản 5N4Đ: Tokyo – Núi Phú Sĩ – Nagoya – Kyoto – Osaka')]
    const ids = (name: string) => addTargets(row('a', [['2027-01-05', 10]], { name }), 's', tours, [], [], TODAY).map((t) => t.tour.id)
    expect(ids('OSAKA – KYOTO – NAGOYA – NÚI PHÚ SĨ – TOKYO')).toEqual(['t1'])
    expect(ids('TOKYO – NÚI PHÚ SĨ – NAGOYA – KYOTO – OSAKA')).toEqual(['t2'])
    expect(ids('NAGOYA - OSAKA - KYOTO - PHÚ SĨ - TOKYO')).toEqual([])
    const china = addTargets(row('a', [['2027-01-05', 10]], { name: 'HẢI PHÒNG - BẮC KINH - THƯỢNG HẢI' }), 's', [tour('t3', 'Tour Bắc Kinh Thượng Hải 5N4Đ')], [], [], TODAY)
    expect(china).toHaveLength(1)
  })
  it('leaves out tours of another table, daily tours and rows without a price', () => {
    const tours = [tour('t1', 'Tour Bắc Kinh Thượng Hải')]
    const link = { tourId: 't1', priceSheetId: 'other', programKey: 'a', programName: 'A' }
    const priced = row('a', [['2027-01-05', 10]])
    expect(addTargets(priced, 's', tours, [link], [], TODAY)).toEqual([])
    expect(addTargets(row('a', [['2027-01-05']]), 's', tours, [], [], TODAY)).toEqual([])
    expect(addTargets(priced, 's', tours, [{ ...link, priceSheetId: 's' }], [priced], TODAY)).toHaveLength(1)
  })
  it('a tour with dates of two rows is no longer asked to drop the second row', () => {
    const rows = [row('a', [['2027-01-05', 10_000_000]]), row('b', [['2027-02-06', 10_000_000]])]
    const web = (departureDate: string) => ({ departureDate, priceAdult: 10_000_000, status: 'OPEN' as const })
    const onWeb = { name: 'Tour Bắc Kinh Thượng Hải', departures: [web('2027-01-05'), web('2027-02-06')] }
    const main = { programKey: 'a', programName: 'A' }
    expect(reviewTour(onWeb, followedProgram(main, rows), {}, TODAY).rows.map((r) => r.kind)).toEqual(['GONE'])
    expect(reviewTour(onWeb, followedProgram({ ...main, also: [{ programKey: 'b', programName: 'B' }] }, rows), {}, TODAY).rows).toEqual([])
  })
  it('adds the ticked dates of several rows and remembers the unticked ones', () => {
    const web = { name: 'Tour Bắc Kinh Thượng Hải', kept: { '2027-03-06': 12_000_000, '2027-05-01': 'GONE' as const }, departures: [{ departureDate: '2027-01-05', priceAdult: 12_000_000, status: 'OPEN' as const }] }
    const rows = [
      { program: row('a', [['2027-01-05', 12_000_000], ['2027-02-06', 12_500_000]]), skip: ['2027-02-06'] },
      { program: row('b', [['2027-03-06', 12_000_000], ['2027-04-06', 20_000_000], ['2027-04-09']]), skip: [] },
    ]
    const { add, wait, left, kept } = pickDates(web, rows, TODAY)
    expect([add.map((r) => r.date), wait, left]).toEqual([['2027-03-06'], 1, 1])
    expect(kept).toEqual({ '2027-02-06': 12_500_000, '2027-05-01': 'GONE' })
  })
})
