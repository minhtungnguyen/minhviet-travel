import { describe, expect, it } from 'vitest'
import type { LinkedSheet } from '@/lib/ai-import/xlsx'
import { validity } from '@/lib/supplier-sheets/daily'
import { diffPrograms, looksHalfDone } from '@/lib/supplier-sheets/diff'
import { changeMessages, reminderMessages } from '@/lib/supplier-sheets/messages'
import type { PriceSheet, SheetProgram } from '@/lib/supplier-sheets/model'
import { parseSupplierSheets } from '@/lib/supplier-sheets/parse'
import { dueReminders, runningOut, stepOf } from '@/lib/supplier-sheets/reminders'
import { suggestPrograms } from '@/lib/supplier-sheets/seats'

// Fake supplier, fake prices; the layout copies what suppliers really send.
const TODAY = '2026-12-31'
const HEAD = [
  ['TOUR CODE', 'TOUR', 'ITINERARY', 'PUBLIC RATE', '', 'PARTNER RATE', ''],
  ['TOUR CODE', 'TOUR', 'ITINERARY', 'NGƯỜI LỚN/ ADLT', 'TRẺ EM/ CHD', 'NGƯỜI LỚN/ ADLT', 'TRẺ EM/ CHD'],
]
const TOURS = [
  ['FAKE01', 'TOUR ĐẢO A\nISLAND A\nPhụ thu khu vực Bắc', 'LINK', '900.000', '700.000', '600.000', '500.000'],
  ['FAKE01**', 'TOUR ĐẢO A BUFFET', 'LINK', '1.000.000', '800.000', '750.000', '600.000'],
  ['FAKE02', 'CÂU MỰC', '', '400.000', '', '300.000', ''],
  ['', 'TREKKING SUỐI', '', '2.000.000', '', '1.800.000', ''],
]
const TAIL = [
  ['Chính sách trẻ em :\n- Dưới 1m miễn phí'],
  ['', 'DIỄN GIẢI', '', 'MỨC PHỤ THU'],
  ['Trung Tâm', 'Khu trung tâm', '', 'KHÔNG PHỤ THU'],
  ['Bắc Đảo', 'Khu Bắc Đảo', '', '100,000đ/khách'],
]
const title = (from = 'Áp dụng từ ngày 11/10/2026 đến khi có thông báo mới') => [['DAILY TOUR'], [from], ['Không áp dụng các ngày lễ, tết - LỄ, TẾT PHỤ THU 20% (*)']]
const sheet = (rows: string[][], name = 'GHÉP'): LinkedSheet => ({ name, rows, links: rows.map((r) => (r[2] === 'LINK' ? [undefined, undefined, `https://ncc.test/${r[0]}`] : [])) })
const read = (tours = TOURS, head = title(), tail = TAIL, others: LinkedSheet[] = []): SheetProgram[] => {
  const r = parseSupplierSheets([sheet([...head, ...HEAD, ...tours, ...tail]), ...others], TODAY)
  if (!r.ok) throw new Error(r.error)
  return r.programs
}

describe('đọc bảng hằng ngày theo mã tour', () => {
  it('reads retail and agent prices under a heading of two rows', () => {
    const p = read()
    expect(p.map((x) => [x.key, x.daily!.code, x.daily!.adult, x.daily!.child, x.daily!.agentAdult, x.daily!.agentChild])).toEqual([
      ['fake01', 'FAKE01', 900_000, 700_000, 600_000, 500_000],
      ['fake01**', 'FAKE01**', 1_000_000, 800_000, 750_000, 600_000],
      ['fake02', 'FAKE02', 400_000, undefined, 300_000, undefined],
      ['trekking suoi', undefined, 2_000_000, undefined, 1_800_000, undefined],
    ])
    expect(p[0]).toMatchObject({ name: 'TOUR ĐẢO A', remark: 'ISLAND A · Phụ thu khu vực Bắc', links: ['https://ncc.test/FAKE01'], departures: [] })
    expect(p[0].daily!.table).toMatchObject({ validFrom: '2026-10-11', holiday: '20%', childPolicy: '- Dưới 1m miễn phí', areas: [{ name: 'Bắc Đảo', fee: 100_000 }] })
    expect(p[0].daily!.table.validTo).toBeUndefined()
  })
  it('keeps a coded tour without a price, blank rows and titles, and stops at the next table', () => {
    const p = read([TOURS[0], ['', '', '', '', '', '', ''], ['PHÍA NAM', '', '', '', '', '', ''], ['FAKE09', 'LẶN BIỂN', '', 'Liên hệ', '', 'Liên hệ', ''], ['PLACE', 'TICKETS', '', 'RATE', '', '', ''], ['Bến A', 'Vé cáp', '', '70.000', '', '70.000', '']])
    expect(p.map((x) => [x.key, x.daily!.agentAdult])).toEqual([['fake01', 600_000], ['fake09', undefined]])
  })
  it('reads "Công bố / Thu về", and an agent-only table in thousands with its end date', () => {
    const net = [['DAILY'], ['KHU VỰC', 'XYZ CODE', 'CHƯƠNG TRÌNH', 'LƯU Ý', 'Partner (VND)', ''], ['KHU VỰC', 'XYZ CODE', 'CHƯƠNG TRÌNH', 'LƯU Ý', 'Công bố', 'Thu về'], ['Bến A', 'BA01', 'Tour A', 'Không cáp', '900.000', '800.000'], ['Bến A', '', 'Tour A', 'Có cáp', '1.100.000', '950.000']]
    const old = [['DAILY'], ['PRICES APPLY FROM JANUARY 1, 2026 TO MAY 31, 2026'], ['CODE TOUR', 'CHƯƠNG TRÌNH', 'Partner rate', '', 'THỜI GIAN'], ['CODE TOUR', 'CHƯƠNG TRÌNH', 'Việt Nam', 'Quốc tế', 'THỜI GIAN'], ['CODE 1', 'Tour B', '1.100', '1.120', '7:30-17:00'], ['- Holiday surcharge: **100,000 VND per person**']]
    const r = parseSupplierSheets([sheet(net, 'BẮC'), sheet(old, 'TRUNG'), sheet([['TOUR CODE', 'TOUR', '1 pax'], ['P01', 'Riêng', '5.000.000']], 'RIÊNG')], TODAY)
    if (!r.ok) throw new Error(r.error)
    expect(r.tabs).toEqual(['BẮC', 'TRUNG'])
    expect(r.programs.map((p) => [p.key, p.tab, p.section, p.daily!.adult, p.daily!.agentAdult])).toEqual([['ba01', 'BẮC', 'Bến A', 900_000, 800_000], ['tour a co cap', 'BẮC', 'Bến A', 1_100_000, 950_000], ['code 1', 'TRUNG', undefined, undefined, 1_100_000]])
    expect(r.programs[2]).toMatchObject({ note: '7:30-17:00 · Giá đại lý khách quốc tế 1.120.000đ', daily: { table: { validFrom: '2026-01-01', validTo: '2026-05-31', holiday: '100.000đ', unreadTabs: ['RIÊNG'] } } })
  })
  it('ignores days that do not exist', () => expect(validity(['Áp dụng từ 31/02/2026'])).toEqual({}))
})

describe('thay đổi của bảng hằng ngày', () => {
  it('is silent when nothing changed', () => expect(diffPrograms(read(), read(), TODAY)).toEqual([]))
  it('reports prices, a new and a dropped tour, and the surcharge once', () => {
    const next = [['FAKE01', ...TOURS[0].slice(1, 3), '950.000', '700.000', '640.000', '500.000'], TOURS[1], TOURS[3], ['FAKE22', 'TOUR MỚI', '', '800.000', '', '650.000', '']]
    const changes = diffPrograms(read(), read(next, title(), [...TAIL.slice(0, 3), ['Bắc Đảo', 'x', '', '150,000đ/khách']]), TODAY)
    expect(changes.map((c) => [c.kind, c.name, c.lines])).toEqual([
      ['CHANGED', 'FAKE01 TOUR ĐẢO A', ['Bán lẻ người lớn: 900.000đ → 950.000đ', 'Giá đại lý người lớn: 600.000đ → 640.000đ']],
      ['NEW', 'FAKE22 TOUR MỚI', ['Bán lẻ người lớn: 800.000đ', 'Giá đại lý người lớn: 650.000đ']],
      ['GONE', 'FAKE02 CÂU MỰC', []],
      ['CHANGED', 'Điều kiện chung', ['Phụ thu đón Bắc Đảo: 100.000đ → 150.000đ']],
    ])
    const text = changeMessages('NCC', changes, TODAY, 'https://x.test').join('\n')
    expect(text).toContain('Giá đại lý người lớn: 600.000đ → 640.000đ')
    expect(text).toContain('Không còn trong bảng. Kiểm tra lại')
    expect(text).not.toContain('Nhập bằng AI')
  })
  it('a tour that gets its code is the same tour; a new end date is one line', () => {
    const coded = TOURS.map((t) => (t[0] ? t : ['FAKE11', ...t.slice(1)]))
    expect(diffPrograms(read(), read(coded), TODAY)).toEqual([])
    expect(diffPrograms(read(), read(TOURS, title('Áp dụng từ ngày 11/10/2026 đến 31/03/2027')), TODAY).map((c) => c.lines)).toEqual([['Hết hạn: không ghi → 31/03/2027']])
  })
  it('a new link on a daily tour is a web page of the supplier, not a file to import', () => {
    const moved = read().map((p, i) => (i ? p : { ...p, links: ['https://ncc.test/moi'] }))
    const text = changeMessages('NCC', diffPrograms(read(), moved, TODAY), TODAY, 'https://x.test').join()
    expect(text).toContain('Trang chương trình mới')
    expect(text).not.toContain('Nhập bằng AI')
  })
  it('smells a table that is being edited, and is never offered for a tour with dates', () => {
    expect(looksHalfDone(read(), read(TOURS.slice(0, 1)), TODAY)).toBe(true)
    expect(suggestPrograms({ name: 'Tour đảo trekking suối', dates: [] }, read(), TODAY)).toEqual([])
  })
})

describe('nhắc hạn bảng giá', () => {
  const at = (today: string, programs: SheetProgram[], extra: Partial<PriceSheet> = {}) =>
    runningOut([], [{ id: 's', websiteId: 'w', supplierId: 'n', categoryKey: 'GROUP_TOUR', label: 'Bảng A', sheetId: 'x', sourceType: 'SHEET', tabs: [], skippedTabs: [], enabled: true, remindDays: 45, createdAt: '2026-12-31T01:00:00Z', programs, ...extra }], { n: 'NCC' }, today)
  it('counts down to the end date of the table, once for all its tours', () => {
    const p = read(TOURS, title('Áp dụng từ 11/10/2026 đến 31/03/2027'))
    expect(at('2027-02-13', p)).toEqual([])
    expect(at('2027-02-14', p).map((i) => [i.name, i.daysLeft])).toEqual([['Bảng giá Bảng A', 45]])
    expect(at('2027-04-01', p)).toEqual([])
  })
  it('without an end date asks once after every 90 days without a change', () => {
    const p = read()
    expect(at('2027-03-30', p)).toEqual([])
    const [first] = dueReminders(at('2027-03-31', p), [])
    expect(first.unchangedDays).toBe(90)
    const sent = [{ itemKey: first.key, lastDate: first.lastDate, days: stepOf(first) }]
    expect(dueReminders(at('2027-04-20', p), sent)).toEqual([])
    expect(dueReminders(at('2027-06-29', p), sent)).toHaveLength(1)
    expect(at('2027-04-20', p, { changedAt: '2027-03-01T00:00:00Z' })).toEqual([])
    const text = reminderMessages([first], 'https://x.test').join()
    expect(text).toContain('đã 90 ngày không đổi')
    expect(text).not.toContain('Sắp hết lịch')
  })
})
