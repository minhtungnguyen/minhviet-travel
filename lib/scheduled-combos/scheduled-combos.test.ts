import { describe, expect, it } from 'vitest'
import { formatNumber, readStyles } from '@/lib/ai-import/xlsx'
import { scheduledComboContentSchema, scheduledComboContentSeed } from '@/lib/scheduled-combos/cms-content'
import { defaultTicked, diffSchedule } from '@/lib/scheduled-combos/diff'
import { bookableDepartures, comboPriceFrom, estimate, monthGrid, seatsCheckedLabel, shownAvailability } from '@/lib/scheduled-combos/derive'
import { parseAges, parseDateRange, parseMoney, parseSchedule } from '@/lib/scheduled-combos/sheet-parser'
import { comboInputSchema, type Combo, type ComboDeparture } from '@/lib/scheduled-combos/schema'

const priceClasses = [
  { key: 'h3', label: 'Khách sạn 3 sao', match: ['3*'] },
  { key: 'h4', label: 'Khách sạn 4 sao', match: ['4*'] },
  { key: 'villa', label: 'Villa', match: ['villa', 'meyhomes'] },
]
const ageBands = [
  { key: 'adult', label: 'Người lớn', minAge: 12, maxAge: 120 },
  { key: 'child', label: 'Trẻ em 6 – 11', minAge: 6, maxAge: 11 },
  { key: 'small', label: 'Trẻ em 2 – 5', minAge: 2, maxAge: 5 },
]
const opts = { priceClasses, ageBands, needsFlight: true, today: '2026-12-22' }

// Same shape as the supplier's file: header words, order and Excel's date-shaped ages (made-up amounts).
const hanoi = (rows: string[][]) => ({
  name: 'HN-PQ Q1',
  rows: [
    ['COMBO (HAN PQC HAN) - HÀ NỘI - PHÚ QUỐC'],
    ['Thứ', 'Thời gian', 'Chiều đi', '', 'Chiều về', '', 'Giá combo theo tuổi', '', '', '', '', 'SL', 'Đã chốt', '', '', '', 'Tạm giữ', 'Còn lại sau tạm giữ'],
    ['Thứ', 'Thời gian', 'SHCB', 'Giờ bay', 'SHCB', 'Giờ bay', '> 11 (4*)', '>11 (3*/ Oceanis)', 'Villa Meyhomes từ 6 tuổi', '11/06/2026', '05/02/2026', 'SL', '> 11', '6-<11', '05/02/2026', '<2', 'Tạm giữ', 'Còn lại sau tạm giữ'],
    ...rows,
  ],
})
const haiphong = (rows: string[][]) => ({
  name: 'HPhòng-PQ',
  rows: [
    ['COMBO (HPH PQC HPH)'],
    ['Thứ', 'Thời gian', '', 'Chiều đi', '', 'Chiều về', '', 'Giá combo theo tuổi', '', '', '', '', '', 'Giá combo Meyhomes', '', 'SL', 'Còn lại sau tạm giữ'],
    ['Thứ', '', '', 'Giờ Đi', 'SHCB', 'Giờ về', 'SHCB', '> 11 (4*)', '6-11', '2-5', '>11 (3*/ Oceanis)', '6-11', '2-5', '> 6', '05/02/2026', 'SL', 'Còn lại sau tạm giữ'],
    ...rows,
  ],
})
const HN = ['T3-T6', '05/01-08/01/27', '9G1209', '07:50', '9G1218', '14:40', '5.090', '4.190', '3190', '3090', '2.590', '30', '20', '', '', '', '', '10']

describe('reading one cell', () => {
  it('dates: the year is written once, also across New Year', () => {
    expect(parseDateRange('T5-CN 31/12-03/01/27')).toEqual({ departureDate: '2026-12-31', returnDate: '2027-01-03' })
    expect(parseDateRange('T3-T6 22/12-25/12/26')).toEqual({ departureDate: '2026-12-22', returnDate: '2026-12-25' })
    expect(parseDateRange('31/02-03/03/27')).toBeNull()
    expect(parseDateRange('25/01/27')).toBeNull()
  })
  it('ages, including the ones Excel turned into dates', () => {
    expect(parseAges('11/06/2026')).toEqual({ from: 6, to: 11 })
    expect(parseAges('05/02/2026')).toEqual({ from: 2, to: 5 })
    expect(parseAges('> 11 (4*)')).toEqual({ from: 11, to: 200 })
    expect(parseAges('Villa Meyhomes từ 6 tuổi')).toEqual({ from: 6, to: 200 })
    expect(parseAges('<2')).toBeNull()
  })
  it('money in thousands or in full, never a half-read number', () => {
    expect(parseMoney('5.890')).toBe(5_890_000)
    expect(parseMoney('4990')).toBe(4_990_000)
    expect(parseMoney('5.890.000')).toBe(5_890_000)
    expect(parseMoney('5890,5')).toBeNull()
    expect(parseMoney('Liên hệ')).toBeNull()
    expect(parseMoney('0')).toBeNull()
  })
  it('clock times are not dates', () => {
    const styles = readStyles('<numFmts><numFmt numFmtId="170" formatCode="h:mm"/><numFmt numFmtId="171" formatCode="dd/mm"/></numFmts><cellXfs><xf numFmtId="170"/><xf numFmtId="20"/><xf numFmtId="171"/><xf numFmtId="22"/></cellXfs>')
    expect(styles).toEqual(['time', 'time', 'date', 'date'])
    expect(formatNumber(0.302083333, 'time')).toBe('07:15')
  })
})

describe('reading a schedule', () => {
  it('Hà Nội tab: child prices shared by both hotel classes, one villa price from age 6', () => {
    const [row] = parseSchedule([hanoi([HN])], { ...opts, sourceMatch: 'han pqc han' }).rows
    expect(row).toMatchObject({ outboundCode: '9G1209', outboundTime: '07:50', returnCode: '9G1218', returnTime: '14:40', seats: 10, warnings: [] })
    expect(row.prices).toEqual({
      h4: { adult: 5_090_000, child: 3_090_000, small: 2_590_000 },
      h3: { adult: 4_190_000, child: 3_090_000, small: 2_590_000 },
      villa: { adult: 3_190_000, child: 3_190_000, small: 2_590_000 },
    })
  })
  it('Hải Phòng tab: columns swapped, own child prices per class', () => {
    const r = parseSchedule([haiphong([['4N3Đ', 'T4-T7', '23/12-26/12/26', '08:55', '9G2501', '11:50', '9G2500', '5.490', '3.590', '3.090', '4.690', '3.490', '2.990', '2.990', '2.090', '40', '40']])], opts)
    expect(r.rows[0]).toMatchObject({ outboundTime: '08:55', outboundCode: '9G2501', returnCode: '9G2500', seats: 40, warnings: [] })
    expect(r.rows[0].prices).toEqual({
      h4: { adult: 5_490_000, child: 3_590_000, small: 3_090_000 },
      h3: { adult: 4_690_000, child: 3_490_000, small: 2_990_000 },
      villa: { adult: 2_990_000, child: 2_990_000, small: 2_090_000 },
    })
  })
  it('only the tab of this combo is read', () => {
    expect(parseSchedule([hanoi([HN])], { ...opts, sourceMatch: 'HPH PQC HPH' }).sheets).toEqual([])
  })
  it('seats without a price = "Liên hệ"; a class without its adult price is left out', () => {
    const noPrice = [...HN]
    noPrice.splice(6, 5, '', '', '', '', '')
    const childOnly = [...HN]
    childOnly.splice(6, 3, '', '', '')
    const r = parseSchedule([hanoi([noPrice])], opts)
    expect(r.rows[0]).toMatchObject({ prices: {}, seats: 10, warnings: [] })
    expect(parseSchedule([hanoi([childOnly])], opts).rows[0].prices).toEqual({})
  })
  it('past rows, totals and half-filled rows never become dates', () => {
    const past = HN.with(1, '01/10-04/10/26').with(0, '')
    const total = ['', '', '', '', '', '', '', '', '', '', '', '4.880', '', '', '', '', '', '3.438']
    const single = ['', '25/01/27', '', '', '', '', '', '', '', '', '', '6', '', '', '', '', '', '6']
    const r = parseSchedule([hanoi([past, total, single])], opts)
    expect(r.rows).toEqual([])
    expect(r.pastRows).toBe(1)
    expect(r.skipped).toHaveLength(1)
  })
  it('doubtful rows are kept but flagged', () => {
    const flags = (row: string[]) => parseSchedule([hanoi([row])], opts).rows[0].warnings.join()
    expect(flags(HN.with(0, 'T4-T7'))).toContain('File ghi thứ')
    expect(flags(HN.with(4, ''))).toContain('chưa ghi chuyến bay về')
    expect(flags(HN.with(17, '-10'))).toContain('số âm')
    expect(flags(HN.with(6, '50.900'))).toBe('')
    expect(flags(HN.with(6, '509'))).toBe('')
    expect(flags(HN.with(6, '59'))).toContain('không chắc')
    const typo = parseSchedule([hanoi([HN.with(1, '01/10-04/10/26').with(0, ''), HN.with(1, '18/10-21/10/27').with(0, '')])], opts)
    expect(typo.rows[0].warnings.join()).toContain('Năm có thể ghi nhầm')
  })
  it('the same flights twice with two prices need a person', () => {
    const r = parseSchedule([hanoi([HN, HN.with(6, '6.090')])], opts)
    expect(r.rows).toHaveLength(1)
    expect(r.rows[0].warnings.join()).toContain('khác giá')
  })
})

const departure = (over: Partial<ComboDeparture> = {}): ComboDeparture => ({
  id: 'd', departureDate: '2027-01-05', returnDate: '2027-01-08', outboundCode: '9G1209', outboundTime: '07:50', returnCode: '9G1218', returnTime: '14:40',
  prices: { h4: { adult: 5_090_000, child: 3_090_000, small: 2_590_000 }, h3: { adult: 4_190_000, child: 3_090_000, small: 2_590_000 }, villa: { adult: 3_190_000, child: 3_190_000, small: 2_590_000 } },
  seats: 10, availability: 'LIMITED', isOpen: true, ...over,
})

describe('comparing with the website', () => {
  const diff = (rows: string[][], current: ComboDeparture[]) => diffSchedule(parseSchedule([hanoi(rows)], opts), current, '2026-12-22')
  it('same file twice = nothing to approve', () => {
    const r = diff([HN], [departure()])
    expect(r.changes).toEqual([])
    expect(r.summary.unchanged).toBe(1)
  })
  it('flags a trip length that differs from nearly every other row', () => {
    const row = (day: number, nights: number) => ({ ...departure(), departureDate: `2027-01-${String(day).padStart(2, '0')}`, returnDate: `2027-01-${String(day + nights).padStart(2, '0')}`, warnings: [], where: 'x' })
    const rows = [...Array.from({ length: 20 }, (_, i) => row(i + 1, 3)), row(25, 1)]
    const { changes } = diffSchedule({ rows, sheets: [{ name: 'x', rows: 21 }], pastRows: 0, skipped: [] }, [], '2026-12-22')
    expect(changes.filter((c) => c.warnings.length).map((c) => c.row.departureDate)).toEqual(['2027-01-25'])
    // Two trip lengths that are both common are both fine.
    const mixed = rows.map((r, i) => (i % 2 ? r : { ...r, returnDate: r.departureDate }))
    expect(diffSchedule({ rows: mixed, sheets: [], pastRows: 0, skipped: [] }, [], '2026-12-22').changes.every((c) => !c.warnings.length)).toBe(true)
  })
  it('CMS text seed is valid', () => {
    expect(scheduledComboContentSchema.parse(scheduledComboContentSeed)).toEqual(scheduledComboContentSeed)
  })
  it('names what changed', () => {
    expect(diff([HN], []).changes[0].kinds).toEqual(['NEW'])
    expect(diff([HN.with(17, '3')], [departure()]).changes[0].kinds).toEqual(['SEATS'])
    expect(diff([HN.with(3, '08:00')], [departure()]).changes[0].kinds).toEqual(['TIME'])
    expect(diff([HN.with(6, '5.290')], [departure()]).changes[0].kinds).toEqual(['PRICE'])
    expect(diff([HN], [departure({ isOpen: false })]).changes[0].kinds).toEqual(['REOPEN'])
    expect(diff([HN], [departure(), departure({ outboundCode: '9G1219' })]).changes[0].kinds).toEqual(['MISSING'])
  })
  it('a price jump is not ticked by default, a normal change is', () => {
    const jump = diff([HN.with(6, '9.090')], [departure()])
    expect(jump.changes[0].warnings[0]).toContain('tăng 79%')
    expect(defaultTicked(jump.changes, jump.summary)).toEqual([])
    const normal = diff([HN.with(6, '5.290')], [departure()])
    expect(defaultTicked(normal.changes, normal.summary)).toHaveLength(1)
  })
  it('a file that drops many dates raises an alert and ticks nothing', () => {
    const many = Array.from({ length: 10 }, (_, i) => departure({ outboundCode: `9G13${10 + i}` }))
    const r = diff([HN], [departure(), ...many])
    expect(r.summary.alerts[0]).toContain('10 trên 11')
    expect(defaultTicked(r.changes, r.summary)).toEqual([])
  })
})

describe('what visitors see', () => {
  const combo = { departures: [departure()], bookingCutoffDays: 2, seatsFreshHours: 24, seatsCheckedAt: '2026-12-22T09:00:00Z', ageBands, priceClasses } as unknown as Combo
  it('seat status expires instead of promising seats that may be gone', () => {
    const at = (iso: string, a: ComboDeparture['availability'] = 'OPEN') => shownAvailability({ availability: a }, combo, new Date(iso))
    expect(at('2026-12-22T12:00:00Z')).toBe('OPEN')
    expect(at('2026-12-23T10:00:00Z')).toBe('ASK')
    expect(at('2026-12-23T10:00:00Z', 'FULL')).toBe('FULL')
  })
  it('tells when the seats were checked, in Vietnam time, until that is too old', () => {
    expect(seatsCheckedLabel({ ...combo, seatsCheckedAt: '2026-12-22T17:05:00Z' }, new Date('2026-12-22T17:20:00Z'))).toBe('00:05, 23/12')
    expect(seatsCheckedLabel(combo, new Date('2026-12-23T10:00:00Z'))).toBe('')
    expect(seatsCheckedLabel({ ...combo, seatsCheckedAt: undefined }, new Date('2026-12-22T17:20:00Z'))).toBe('')
  })
  it('stops two days before the flight', () => {
    expect(bookableDepartures(combo, '2027-01-03')).toHaveLength(1)
    expect(bookableDepartures(combo, '2027-01-04')).toHaveLength(0)
  })
  it('"giá từ" is an adult price of a date that still has seats', () => {
    expect(comboPriceFrom(combo, '2026-12-22')).toEqual({ amount: 3_190_000, classLabel: 'Villa' })
    expect(comboPriceFrom({ ...combo, departures: [departure({ availability: 'FULL' })] }, '2026-12-22')).toBeUndefined()
  })
  it('the estimate never hides a missing price', () => {
    expect(estimate({ adult: 100, child: 50 }, { adult: 2, child: 1, small: 1 }, ageBands)).toEqual({ total: 250, missing: ['Trẻ em 2 – 5'] })
  })
  it('month grid starts on Monday', () => {
    expect(monthGrid('2027-01').indexOf('2027-01-01')).toBe(4)
  })
})

describe('combo form', () => {
  const base = { slug: 'a-b', name: 'Combo', destination: 'Phú Quốc', components: ['HOTEL'], priceClasses, ageBands }
  it('overlapping ages and publishing without a photo are refused', () => {
    expect(comboInputSchema.safeParse(base).success).toBe(true)
    expect(comboInputSchema.safeParse({ ...base, ageBands: [...ageBands, { key: 'x', label: 'X', minAge: 10, maxAge: 14 }] }).success).toBe(false)
    expect(comboInputSchema.safeParse({ ...base, status: 'PUBLISHED' }).success).toBe(false)
  })
})
