import { describe, expect, it } from 'vitest'
import type { LinkedSheet } from '@/lib/ai-import/xlsx'
import { followLinks } from '@/lib/supplier-sheets/seats'
import { diffPrograms, looksHalfDone } from '@/lib/supplier-sheets/diff'
import { changeMessages, dateList, reminderMessages } from '@/lib/supplier-sheets/messages'
import { costOf, priceSheetInputSchema, type PriceSheet, type SheetProgram } from '@/lib/supplier-sheets/model'
import { cleanLink, parseDays, parseSupplierSheets } from '@/lib/supplier-sheets/parse'
import { money } from '@/lib/supplier-sheets/text'
import { dueReminders, runningOut, stepOf } from '@/lib/supplier-sheets/reminders'

// Fake supplier, fake prices; the layout copies what suppliers really send.
const TODAY = '2026-12-27'
const HEAD = ['STT', 'HÀNH TRÌNH', 'THỜI GIAN', 'PHƯƠNG TIỆN', 'THÁNG', 'NGÀY KH', 'GIÁ VNĐ', 'COM', 'LINK CT', 'GHI CHÚ']
const DOC = 'https://docs.google.com/document/d/FAKE_A/edit?usp=sharing&ouid=1'
type Line = [name: string, month: string, days: string, price?: string, com?: string, url?: string, note?: string]
const sheet = (lines: (Line | string)[], head = HEAD): LinkedSheet => {
  const rows = [['', 'TOUR CHẠY CỜ', '', ''], head]
  const links: (string | undefined)[][] = [[], []]
  for (const l of lines) {
    rows.push(typeof l === 'string' ? [l] : ['1', l[0], '4N3D', 'Ô TÔ', l[1], l[2], l[3] ?? '', l[4] ?? '', l[5] ? 'WORD' : '', l[6] ?? ''])
    links.push(typeof l === 'string' ? [] : Array(8).fill(undefined).concat(l[5]))
  }
  return { name: 'LKH', rows, links }
}
const read = (lines: (Line | string)[], today = TODAY, previous?: SheetProgram[]) => {
  const r = parseSupplierSheets([sheet(lines)], today, previous)
  if (!r.ok) throw new Error(r.error)
  return r.programs
}
const dates = (p: SheetProgram) => p.departures.map((d) => d.date)

describe('đọc ô ngày', () => {
  const days = (text: string, month: number | null = 2, endsToo = false) => parseDays(text, month === null ? null : { month }, endsToo).map((d) => `${d.day}/${d.month}${d.year ? `/${d.year}` : ''}`)
  it('reads day lists the way suppliers type them', () => {
    expect(days('2 (26 tết), 9 (M4 tết)')).toEqual(['2/2', '9/2'])
    expect(days('16. 23')).toEqual(['16/2', '23/2'])
    expect(days('01 (Tết DL)', 1)).toEqual(['1/1'])
    expect(days('16 Giỗ tổ', 4)).toEqual(['16/4'])
    expect(days('Tối 30', 12)).toEqual(['30/12'])
    expect(days('KM 16/2')).toEqual(['16/2'])
    expect(days('30/08; 03/09', null)).toEqual(['30/8', '3/9'])
    expect(days('Tháng 4: 15, 29', null)).toEqual(['15/4', '29/4'])
    expect(days('18, 19/2/2027', null)).toEqual(['18/2/2027', '19/2/2027'])
  })
  it('a slash between days is a list, not day/month', () => {
    expect(days('THÁNG 12：27\nTHÁNG 1：3/10/11\nTHÁNG 2: 1/14', null)).toEqual(['27/12', '3/1', '10/1', '11/1', '1/2', '14/2'])
    expect(days('THÁNG 12:17/18', null)).toEqual(['17/12', '18/12'])
    expect(days('THÁNG 2: 6/8', null)).toEqual(['6/2', '8/2'])
    expect(days('3/4/10/11/17/18/24/25', 1)).toHaveLength(8)
    expect(days('Tháng 2: 16/2; 23/2', null)).toEqual(['16/2', '23/2'])
    expect(days('Tháng 3/2027: 5, 12', null)).toEqual(['5/3/2027', '12/3/2027'])
    // No month anywhere: better no date than a wrong one.
    expect(days('3/10/11/17', null)).toEqual([])
  })
  it('a lone pair of full dates is departure and return', () => {
    expect(days('29/10 - 03/11', null)).toEqual(['29/10'])
    expect(days('16/10 -21/10', 10)).toEqual(['16/10'])
    expect(days('03/02 - 08/02 (27 TẾT ÂM)', 2)).toEqual(['3/2'])
  })
  it('does not take hours, seats, lunar or impossible days for dates', () => {
    expect(days('KH 22h, 14:55, còn 8 chỗ')).toEqual([])
    expect(days('6, mùng 1 AL')).toEqual(['6/2'])
    expect(days('30, 45')).toEqual([])
  })
  it('keeps the departure of "ngày khởi hành - kết thúc"', () => {
    expect(days('01-03/01/2027', null, true)).toEqual(['1/1/2027'])
    expect(days('21/2 - 22/2. Mùng 5 tết', null, true)).toEqual(['21/2'])
  })
})

describe('đọc tiền', () => {
  it('knows đồng, nghìn and triệu', () => {
    expect(money('7.990.000', 100_000)).toBe(7_990_000)
    expect(money('5.490k', 100_000)).toBe(5_490_000)
    expect(money('7,5 triệu', 100_000)).toBe(7_500_000)
    expect(money('600', 10_000)).toBe(600_000)
    expect(money('1000K', 10_000)).toBe(1_000_000)
    expect(money('', 10_000)).toBeUndefined()
  })
})

describe('đọc bảng tổng hợp', () => {
  it('groups rows into programmes with price, Com, cost and Word link', () => {
    const [p] = read(['TUYẾN GIẢ 2026', ['TUYẾN A\n2 BỮA LẨU', 'Tháng 12', '31', '7.990.000', '600', DOC, 'update 1.12'], ['TUYẾN A\n2 BỮA LẨU', 'Tháng 2', '7 (Mùng 2 tết)', '9.990.000', '700', DOC], ['TUYẾN A\n2 BỮA LẨU', 'Tháng 4', '30 (lễ)', '', '', DOC]])
    expect(p).toMatchObject({ name: 'TUYẾN A', remark: '2 BỮA LẨU', section: 'TUYẾN GIẢ 2026', duration: '4N3D', note: 'update 1.12', links: ['https://docs.google.com/document/d/FAKE_A/edit'] })
    expect(p.departures).toEqual([
      { date: '2026-12-31', price: 7_990_000, com: 600_000, comNote: undefined },
      { date: '2027-02-07', price: 9_990_000, com: 700_000, comNote: undefined },
      { date: '2027-04-30', price: undefined, com: undefined, comNote: undefined },
    ])
    expect(costOf(p.departures[0])).toBe(7_390_000)
    expect(costOf(p.departures[2])).toBeUndefined()
  })
  it('holiday rows at the end do not push the year forward', () => {
    const [p] = read([['A', 'Tháng 2', '11', '1.000.000'], ['A', 'Tháng 11', '6', '1.000.000'], ['A', 'Tết Tây', 'Tết Tây: 28/12', '1.000.000'], ['A', 'Lễ - tết', 'Tháng 2: 6 (m1 tết)', '1.500.000']])
    expect(dates(p)).toEqual(['2027-02-06', '2027-02-11', '2027-11-06', '2027-12-28'])
  })
  it('a Tết row after December is the next one', () => {
    expect(dates(read([['A', 'Tháng 11', '20', '1.000.000'], ['A', 'Tháng 12', '20', '1.000.000'], ['A', 'Tết', '6/2', '1.500.000']], '2026-10-01')[0])).toEqual(['2026-11-20', '2026-12-20', '2027-02-06'])
  })
  it('a second price group of the same months stays in the same season', () => {
    const [p] = read([['A', '', 'THÁNG 12: 27\nTHÁNG 1: 3/10/11\nTHÁNG 3: 1/7', '10.990.000'], ['A', '', 'THÁNG 12: 28/29\nTHÁNG 1: 7/8/14\nTHÁNG 3: 4/5', '11.990.000']])
    expect(dates(p)).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2027-01-03', '2027-01-07', '2027-01-08', '2027-01-10', '2027-01-11', '2027-01-14', '2027-03-01', '2027-03-04', '2027-03-05', '2027-03-07'])
  })
  it('a list that starts in July is next summer when read in December', () => {
    expect(dates(read([['A', 'Tháng 7', '2', '1.000.000']])[0])).toEqual(['2027-07-02'])
    expect(dates(read([['A', 'Tháng 10', '2', '1.000.000']])[0])).toEqual(['2026-10-02'])
  })
  it('an old list left in the sheet does not come back to life half a year later', () => {
    const lines: Line[] = [['A', 'Tháng 12', '31', '1.000.000'], ['A', 'Tháng 3', '4', '1.000.000']]
    const first = read(lines)
    expect(dates(read(lines, '2027-08-20', first)[0])).toEqual(['2026-12-31', '2027-03-04'])
    // The same months typed again for the next season, with other days.
    expect(dates(read([['A', 'Tháng 12', '31', '1.000.000'], ['A', 'Tháng 3', '9', '1.000.000']], '2027-08-20', first)[0])).toEqual(['2027-12-31', '2028-03-09'])
  })
  it('keeps an adult Com and the full text, ignores a Com that cannot be one', () => {
    const [p] = read([['A', 'Tháng 1', '5', '8.090.000', 'NL: 700k. TE: 600k'], ['A', 'Tháng 1', '6', '8.090.000', '9.000.000']])
    expect(p.departures[0]).toMatchObject({ com: 700_000, comNote: 'NL: 700k. TE: 600k' })
    expect(p.departures[1]).toMatchObject({ com: undefined, comNote: '9.000.000' })
  })
  it('finds the columns by heading in another layout', () => {
    const other: LinkedSheet = { name: 'X', links: [], rows: [['CUNG ĐƯỜNG', 'GIÁ BÁN', 'NGÀY KH - KẾT THÚC', 'HOA HỒNG'], ['TUYẾN B', '5.490k', '18/2 và 19/2', '650k']] }
    const r = parseSupplierSheets([other], TODAY)
    expect(r.ok && r.programs[0].departures).toEqual([{ date: '2027-02-18', price: 5_490_000, com: 650_000 }, { date: '2027-02-19', price: 5_490_000, com: 650_000 }])
  })
  it('one numbered row per date is still one programme', () => {
    const head = ['STT', 'HÀNH TRÌNH', 'LINK CT', 'SỐ NGÀY', 'NGÀY KH', 'GIÁ TOUR', 'COM']
    const rows = [head, ['1', 'A', 'L', '4N3Đ', '05/01/2027', '9000000', '800000'], ['2', 'A', 'L', '4N3Đ', '12/01/2027', '9000000', '800000'], ['3', 'A', 'L', '4N3Đ', '10/03/2024', '9000000', '800000'], ['4', 'A', 'K', '4N3Đ', '12/01/2027', '9900000', '800000']]
    const url = (x: string) => `https://docs.google.com/document/d/${x}/edit`
    const file = (name: string, r = rows): LinkedSheet => ({ name, rows: r, links: r.map((x) => [undefined, undefined, x[2] === 'LINK CT' ? undefined : url(x[2])]) })
    const all = parseSupplierSheets([file('THÁI 2027'), file('THÁI cũ')], TODAY)
    if (!all.ok) throw new Error(all.error)
    expect(all.tabs).toEqual(['THÁI 2027', 'THÁI cũ'])
    expect(all.programs.map((p) => [p.key, p.tab, dates(p)])).toEqual([
      ['a 4n3d', 'THÁI 2027', ['2027-01-05', '2027-01-12']],
      ['a 4n3d #2', 'THÁI 2027', ['2027-01-12']],
      ['a 4n3d @thai cu', 'THÁI cũ', ['2027-01-05', '2027-01-12']],
      ['a 4n3d @thai cu #2', 'THÁI cũ', ['2027-01-12']],
    ])
    const one = parseSupplierSheets([file('THÁI 2027'), file('THÁI cũ')], TODAY, [], ['THÁI cũ'])
    expect(one.ok && [one.tabs.length, one.programs.length]).toEqual([2, 2])
    // The first of two rows of one name goes: only that one is news.
    const left = parseSupplierSheets([file('THÁI 2027', [head, rows[4]]), file('X', [head])], TODAY)
    expect(left.ok && one.ok && diffPrograms(one.programs, left.programs, TODAY).map((c) => [c.kind, c.key])).toEqual([['GONE', 'a 4n3d']])
  })
  it('a list sorted by date mixes two tours: each stays one programme, also right after the change', () => {
    const head = ['HÀNH TRÌNH', 'SỐ NGÀY', 'NGÀY KH', 'GIÁ TOUR']
    const row = (name: string, date: string) => [name, '5N4Đ', date, '9000000']
    const table = (...rows: string[][]) => {
      const r = parseSupplierSheets([{ name: 'X', links: [], rows: [head, ...rows] }], TODAY)
      if (!r.ok) throw new Error(r.error)
      return r.programs
    }
    const now = table(row('A', '01/02/2027'), row('B', '03/02/2027'), row('A', '05/02/2027'), row('B', '07/02/2027'), row('A', '09/02/2027'))
    expect(now.map((p) => [p.key, dates(p)])).toEqual([['a 5n4d', ['2027-02-01', '2027-02-05', '2027-02-09']], ['b 5n4d', ['2027-02-03', '2027-02-07']]])
    // Without a year the order of the rows tells it: nothing is joined.
    expect(table(row('A', '01/02'), row('B', '03/02'), row('A', '05/02')).length).toBe(3)
    // Yesterday's reading still had them apart: no news, and a really new date still is.
    const [a] = now
    const apart = a.departures.map((d, i) => ({ ...a, key: i ? `${a.key} #${i + 1}` : a.key, departures: [d] }))
    expect(diffPrograms(apart, [a], TODAY)).toEqual([])
    expect(diffPrograms(apart.slice(0, 2), [a], TODAY).map((c) => [c.kind, c.added.map((d) => d.date)])).toEqual([['CHANGED', ['2027-02-09']]])
    expect(followLinks([{ tourId: 't', priceSheetId: 's', programKey: 'a 5n4d #3', programTab: a.tab, programName: 'A' }], apart, [a])[0].programKey).toBe('a 5n4d')
  })
  it('says so when the table is not one it knows', () => {
    expect(parseSupplierSheets([{ name: 'X', links: [], rows: [['Tên phòng', 'Giá'], ['Deluxe', '1.000.000']] }], TODAY).ok).toBe(false)
  })
  it('drops sharing marks from Google links', () => {
    expect(cleanLink(DOC)).toBe('https://docs.google.com/document/d/FAKE_A/edit')
    expect(cleanLink('https://example.com/a?b=1')).toBe('https://example.com/a?b=1')
  })
})

describe('bảng đặt tên tour ở cột link', () => {
  const HOW = 'LINK CHƯƠNG TRÌNH\n(Click vào link dưới để lấy chương trình bản word)'
  const table = (rows: string[][], links: (string | undefined)[][] = []) => {
    const r = parseSupplierSheets([{ name: 'T', rows, links: rows.map((_, i) => links[i] ?? []) }], TODAY)
    if (!r.ok) throw new Error(r.error)
    return r.programs
  }
  it('takes the name from the link column, prices in thousands, seats sold of total', () => {
    const [a] = table([['STT', HOW, 'KHỞI HÀNH', '', 'THỜI GIAN', 'HÀNG KHÔNG', 'GIÁ', 'TÌNH TRẠNG CHỖ', 'COM'], ['1', 'TOUR MẪU A.docx', '04/02 (28 TẾT)', 'HAN', '11N10Đ', 'XX', '93.900', '0/25', '6.000'], ['1', 'TOUR MẪU A.docx', '26/08', 'HAN', '11N10Đ', 'XX', '108.900', '15/25', '5.000']], [[], [undefined, DOC]])
    expect(a).toMatchObject({ name: 'TOUR MẪU A', duration: '11N10Đ', links: [cleanLink(DOC)] })
    expect(a.departures).toMatchObject([{ date: '2027-02-04', price: 93_900_000, com: 6_000_000, seats: { status: 'OPEN', total: 25 } }, { date: '2027-08-26', price: 108_900_000, com: 5_000_000, seats: { left: 10 } }])
    expect(a.departures[0].seats?.left).toBeUndefined()
  })
  it('a day tour under one million stays in đồng', () => {
    const [a] = table([['TOUR', 'KHỞI HÀNH', 'GIÁ', 'COM'], ['MẪU', '05/01', '950.000', '100.000'], ['MẪU', '06/01', '850.000', '100.000']])
    expect(a.departures.map((d) => [d.price, d.com])).toEqual([[950_000, 100_000], [850_000, 100_000]])
  })
  it('one heading over a month and a day column', () => {
    const [a] = table([['STT', HOW, 'THỜI GIAN', 'KHỞI HÀNH', '', 'GIÁ', 'COM', 'LINK WEB'], ['1', 'MẪU', '7N6Đ', 'THÁNG 2', '07 (M2 Tết)', '29.590.000 ₫', '1 TRIỆU', ''], ['1', 'MẪU', '7N6Đ', 'THÁNG 3', '07, 09', '24.990.000 ₫', '700.000 ₫', '']])
    expect(dates(a)).toEqual(['2027-02-07', '2027-03-07', '2027-03-09'])
    expect(a.departures.map((d) => d.com)).toEqual([1_000_000, 700_000, 700_000])
  })
  it('puts Com and seats back when the supplier typed them under each other, and says so', () => {
    const head = ['TOUR', 'KHỞI HÀNH', 'THỜI GIAN', 'GIÁ BÁN ( VNĐ )', 'COM ĐẠI LÝ', 'CÒN CHỖ']
    const [a] = table([head, ['MẪU', 'THÁNG 1', '', '', '', ''], ['MẪU', '04/01/2027', '4N3Đ', '6.190.000', '0', '400.000'], ['MẪU', '08/01/2027', '4N3Đ', '6.690.000', '7', '400.000']])
    expect(a.departures).toMatchObject([{ com: 400_000, seats: { status: 'FULL' } }, { com: 400_000, seats: { left: 7 } }])
    expect(a.duration).toBe('4N3Đ')
    expect(a.doubts?.[0]).toContain('nhầm cột')
    const [b] = table([head, ['MẪU', '04/01/2027', '4N3Đ', '6.190.000', '400.000', '7']])
    expect([b.departures[0].com, b.departures[0].seats?.left, b.doubts]).toEqual([400_000, 7, undefined])
  })
  it('"FULL ĐOÀN" beside a seat count closes the date; a count in a hidden column is not used', () => {
    const rows = [['TOUR', 'KHỞI HÀNH', 'GIÁ', 'CÒN NHẬN', 'LINK CHECK CHỖ TẠI ĐÂY'], ['MẪU', '05/01', '9.190.000', '24', 'full đoàn'], ['MẪU', '12/01', '9.190.000', '24', '']]
    const seats = (hiddenColumns?: number[]) => {
      const r = parseSupplierSheets([{ name: 'T', rows, links: rows.map(() => []), hiddenColumns }], TODAY)
      return r.ok && r.programs[0].departures.map((d) => [d.seats?.status, d.seats?.left])
    }
    expect(seats()).toEqual([['FULL', undefined], ['OPEN', 24]])
    expect(seats([3])).toEqual([['FULL', undefined], [undefined, undefined]])
  })
  it('a weekday is not a day of the month, a Com written in words is kept as words', () => {
    const [a] = table([['TOUR', 'KHỞI HÀNH', 'GIÁ', 'CHỖ CÒN', 'COM'], ['MẪU', 'THỨ 7 HÀNG TUẦN\nTẾT DƯƠNG LỊCH 1/1/2027', '1.550.000', '2 sao COM 100, 3 sao COM 200', '20']])
    expect(a.departures).toEqual([{ date: '2027-01-01', price: 1_550_000, com: undefined, comNote: '2 sao COM 100, 3 sao COM 200', seats: { status: 'OPEN', left: 20, text: '20' } }])
  })
  it('several prices in one cell: none is taken, never two joined into one', () => {
    const [a, b, c] = table([['TOUR', 'KHỞI HÀNH', 'GIÁ'], ['MẪU A', '05/01', 'Khách sạn 2 sao: 5.290.000\nKhách sạn 3 sao: 5.690.000'], ['MẪU B', '05/01', '24.990.000\n22.990.000'], ['MẪU C', '05/01', 'NL: 7.990.000 TE: 5.990.000']])
    expect([a, b, c].map((p) => p.departures[0].price)).toEqual([undefined, undefined, 7_990_000])
    expect(a.doubts?.[0]).toContain('nhiều mức')
  })
  it('"ĐÓNG ĐOÀN" in a column without a heading closes the date; a label before the route is not the name', () => {
    const [a] = table([['STT', HOW, 'TIME', 'NGÀY KHỞI HÀNH', 'GIÁ TOUR', 'ĐIỂM NHẤN', '', 'LINK CHECK CHỖ TẠI ĐÂY'], ['1', 'CHƯƠNG TRÌNH TẾT:\nOSAKA - TOKYO', '6N5Đ', '08/02', '47.900.000', 'Tặng quà', 'ĐÓNG ĐOÀN', ''], ['1', 'CHƯƠNG TRÌNH TẾT:\nOSAKA - TOKYO', '6N5Đ', '10/02', '45.900.000', 'Tặng quà', '', '']])
    expect(a.name).toBe('OSAKA - TOKYO')
    expect(a.departures.map((d) => d.seats?.status)).toEqual(['FULL', undefined])
  })
})

describe('so với lần trước', () => {
  const before = read([['A', 'Tháng 1', '5, 12', '8.000.000', '600', DOC], ['B', 'Tháng 2', '9', '5.000.000', '500']])
  it('is silent when nothing changed, also when a date has simply passed', () => {
    expect(diffPrograms(before, before, TODAY)).toEqual([])
    expect(diffPrograms(before, read([['A', 'Tháng 1', '12', '8.000.000', '600', DOC], ['B', 'Tháng 2', '9', '5.000.000', '500']], '2027-01-06', before), '2027-01-06')).toEqual([])
  })
  it('reports new dates, dropped dates, price, Com and a new Word file', () => {
    const after = read([['A', 'Tháng 1', '12', '8.500.000', '700', 'https://docs.google.com/document/d/FAKE_B/edit'], ['A', 'Tháng 7', '2, 9', '9.000.000', '700'], ['C', 'Tháng 3', '3', '4.000.000', '300']])
    const [a, c, b] = diffPrograms(before, after, TODAY)
    expect(a).toMatchObject({ kind: 'CHANGED', removed: ['2027-01-05'], prices: [{ dates: ['2027-01-12'], from: 8_000_000, to: 8_500_000 }], coms: [{ from: 600_000, to: 700_000 }], newLinks: ['https://docs.google.com/document/d/FAKE_B/edit'] })
    expect(a.added.map((d) => d.date)).toEqual(['2027-07-02', '2027-07-09'])
    expect([c.kind, b.kind]).toEqual(['NEW', 'GONE'])
  })
  it('follows a renamed programme by its Word file', () => {
    const changes = diffPrograms(before, read([['A - NO SHOP', 'Tháng 1', '5, 12', '8.000.000', '600', DOC], ['B', 'Tháng 2', '9', '5.000.000', '500']]), TODAY)
    expect(changes).toEqual([])
  })
  it('smells a table that is being edited', () => {
    const many = read(['A', 'B', 'C', 'D'].map((n): Line => [n, 'Tháng 3', '3', '1.000.000']))
    expect(looksHalfDone(many, many.slice(0, 1), TODAY)).toBe(true)
    expect(looksHalfDone(many, many.slice(0, 2), TODAY)).toBe(false)
  })
  it('writes a message a person can act on, with user text escaped', () => {
    const after = read([['A', 'Tháng 1', '5, 12', '8.000.000', '600', DOC], ['B', 'Tháng 2', '9', '5.500.000', '500'], ['C <b> & D', 'Tháng 7', '2, 9', '4.000.000', '300', DOC.replace('FAKE_A', 'FAKE_C')]])
    const [text] = changeMessages('NCC Giả', diffPrograms(before, after, TODAY), TODAY, 'https://x.test')
    expect(text).toContain('C &lt;b&gt; &amp; D')
    expect(text).toContain('2 ngày mới: 02, 09/07/2027')
    expect(text).toContain('Giá bán: 5.000.000đ → <b>5.500.000đ</b> (09/02/2027)')
    expect(text).toContain('đưa vào Nhập bằng AI')
    expect(text.indexOf('🆕')).toBeLessThan(text.indexOf('✏️'))
    expect(dateList(['2026-12-30', '2027-01-02'], TODAY)).toBe('30/12; 02/01/2027')
  })
})

describe('nhắc hết lịch', () => {
  const priceSheet: PriceSheet = { id: 's1', websiteId: 'w', supplierId: 'n1', categoryKey: 'GROUP_TOUR', sheetId: 'x', sourceType: 'SHEET', tabs: [], skippedTabs: [], enabled: true, remindDays: 45, programs: read([['Hong Kong', 'Tháng 2', '9', '1.000.000'], ['Thượng Hải', 'Tháng 11', '20', '1.000.000']], '2027-01-01') }
  const at = (today: string, extra = {}) => runningOut([{ id: 't1', name: 'Tour web', supplierId: 'n1', supplierName: 'NCC', lastDate: '2027-02-10', recurrence: null }], [{ ...priceSheet, ...extra }], { n1: 'NCC' }, today)

  it('counts each programme by itself: 45 days before its own last date', () => {
    expect(at('2026-12-25')).toEqual([])
    expect(at('2026-12-26').map((i) => [i.name, i.daysLeft])).toEqual([['Hong Kong 4N3D', 45]])
    expect(at('2026-12-27').map((i) => i.key)).toEqual(['sheet:s1:hong kong 4n3d', 'tour:t1'])
  })
  it('says 45 once, 15 once, and "đã hết lịch" once for the web', () => {
    const say = (today: string, sent: { itemKey: string; lastDate: string; days: number }[]) => {
      const due = dueReminders(at(today), sent)
      return { due: due.map((i) => `${i.key.split(':')[0]}${stepOf(i)}`), sent: [...sent, ...due.map((i) => ({ itemKey: i.key, lastDate: i.lastDate, days: stepOf(i) }))] }
    }
    const a = say('2026-12-28', [])
    expect(a.due).toEqual(['sheet45', 'tour45'])
    const b = say('2026-12-29', a.sent)
    expect(b.due).toEqual([])
    const c = say('2027-01-26', b.sent)
    expect(c.due).toEqual(['sheet15', 'tour15'])
    const d = say('2027-02-11', c.sent)
    expect(d.due).toEqual(['tour0'])
    expect(say('2027-02-20', d.sent).due).toEqual([])
  })
  it('a new last date starts over; a changed number of days does not repeat', () => {
    const sent = [{ itemKey: 'tour:t1', lastDate: '2027-02-10', days: 45 }]
    expect(dueReminders(at('2027-01-05', { remindDays: 60 }), sent).map((i) => i.key)).not.toContain('tour:t1')
    expect(dueReminders(at('2027-01-05'), [{ ...sent[0], lastDate: '2027-01-20' }]).map((i) => i.key)).toContain('tour:t1')
  })
  it('leaves out daily tours, tours without dates and paused sheets', () => {
    const tours = [{ id: 'a', name: 'Hàng ngày', recurrence: {}, lastDate: '2027-01-01' }, { id: 'b', name: 'Chưa có ngày' }, { id: 'c', name: 'Theo mùa', recurrence: { endDate: '2027-01-10' } }]
    expect(runningOut(tours, [{ ...priceSheet, enabled: false }], {}, TODAY).map((i) => [i.name, i.supplierName])).toEqual([['Theo mùa', 'Chưa gắn nhà cung cấp']])
  })
  it('groups one message by supplier', () => {
    const [text] = reminderMessages(at('2027-01-05'), 'https://x.test')
    expect(text).toContain('2 chương trình cần xin lịch mới')
    expect(text.match(/<b>NCC<\/b>/g)).toHaveLength(1)
    expect(text).toContain('ngày cuối 10/02/2027, còn 36 ngày')
    expect(reminderMessages([], 'https://x.test')).toEqual([])
  })
  it('accepts 16 to 180 days', () => {
    const input = { categoryKey: 'GROUP_TOUR', link: 'x', enabled: true, label: '' }
    expect(priceSheetInputSchema.parse({ ...input, remindDays: '45' })).toMatchObject({ remindDays: 45, label: undefined })
    expect(priceSheetInputSchema.safeParse({ ...input, remindDays: '10' }).success).toBe(false)
  })
})
