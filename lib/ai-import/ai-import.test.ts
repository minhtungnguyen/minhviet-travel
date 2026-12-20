import { describe, expect, it } from 'vitest'
import { groupToursSeed } from '@/lib/group-tours/group-tours-seed'
import { htmlToPlainText, normalizeForSearch, safeStorageName } from '@/lib/ai-import/text'
import {
  DA_NANG_MARKUP,
  buildCorpus,
  checkExtraction,
  countFlags,
  dateInQuote,
  markupFor,
  priceInQuote,
  toImportTour,
  verifyQuote,
  type CheckOptions,
  type SourceText,
  percentOf,
  AGE_AT_DEPARTURE_RULE,
} from '@/lib/ai-import/group-tours/checks'
import { bestMatch, compareWithExisting } from '@/lib/ai-import/group-tours/compare'
import { summarizeAccuracy } from '@/lib/ai-import/group-tours/accuracy'
import { aiExtractionSchema, type AiTour } from '@/lib/ai-import/group-tours/ai-schema'
import { flagKey, jobOptionsSchema, vietnamMonthStart, vietnamToday } from '@/lib/ai-import/job-model'
import { importTourSchema } from '@/lib/group-tours/import-format'

// Text as extracted from the Đài Loan supplier .docx (fake excerpt, same shape).
const TAIWAN_TEXT = `HÀ NỘI – CAO HÙNG – ĐÀI TRUNG – ĐÀI BẮC – HÀ NỘI
Thời gian: 5 ngày 4 đêm
Hãng hàng không: Vietnam airlines
NGÀY 1: | HÀ NỘI – CAO HÙNG | (Ăn trưa, tối)
GIÁ TRỌN GÓI
LỊCH KHỞI HÀNH | NGƯỜI LỚN | TRẺ EM / TỪ 2 – DƯỚI 11 TUỔI | TRẺ EM / DƯỚI 2T
03/11/2027 / 10/11/2027 | 14.990.000đ | 90% | 25%
02/03/2027 / 16/03/2027 | 16.490.000đ | 90% | 25%
Liên hệ: Công ty ABC Travel 0912 345 678`

const SOURCES: SourceText[] = [{ name: 'tour-dai-loan.docx', kind: 'docx', text: TAIWAN_TEXT }]

function day(n: number) {
  return { day: n, title: `Ngày ${n}`, meals: 'Sáng, trưa, tối', description: 'Tham quan.', overnight: null }
}

function tour(overrides: Partial<AiTour> = {}): AiTour {
  return {
    market: 'INTERNATIONAL',
    code: null,
    name: 'Đài Loan 5N4Đ: Cao Hùng – Đài Trung – Đài Bắc',
    route: 'Hà Nội – Cao Hùng – Đài Trung – Đài Bắc – Hà Nội',
    summary: 'Bay thẳng Vietnam Airlines tới Cao Hùng, về từ Đài Bắc.',
    durationDays: 5,
    durationNights: 4,
    departureCities: ['Hà Nội'],
    region: 'Đông Bắc Á',
    countries: ['Đài Loan'],
    destinations: ['Cao Hùng', 'Đài Trung', 'Đài Bắc'],
    themes: [],
    transportModes: ['FLIGHT'],
    carrier: 'Vietnam Airlines',
    transportLegs: [],
    transportNote: null,
    hotelStarsMin: null,
    hotelStarsMax: null,
    hotelNote: null,
    groupSizeNote: null,
    singleSupplementNote: null,
    highlights: ['Du thuyền Hồ Nhật Nguyệt'],
    itinerary: [1, 2, 3, 4, 5].map(day),
    includes: [],
    excludes: [],
    childPolicy: [],
    notes: [],
    cancellationPolicy: [],
    departures: [
      {
        departureDate: '2027-03-02',
        returnDate: null,
        yearAssumed: false,
        priceAdult: 16_490_000,
        priceChild: null,
        priceChildNote: '90% giá người lớn',
        priceInfant: null,
        priceInfantNote: '25% giá người lớn',
        singleSupplement: 4_000_000,
        seatsTotal: null,
        status: 'OPEN',
        note: null,
        dateQuote: '02/03/2027 / 16/03/2027',
        priceQuote: '02/03/2027 / 16/03/2027 | 16.490.000đ',
      },
      {
        departureDate: '2027-03-16',
        returnDate: null,
        yearAssumed: false,
        priceAdult: 16_490_000,
        priceChild: null,
        priceChildNote: '90% giá người lớn',
        priceInfant: null,
        priceInfantNote: '25% giá người lớn',
        singleSupplement: null,
        seatsTotal: null,
        status: 'OPEN',
        note: null,
        dateQuote: '02/03/2027 / 16/03/2027',
        priceQuote: '16.490.000đ',
      },
    ],
    recurrence: null,
    priceOptions: [],
    priceKind: 'RETAIL',
    supplierMentions: ['ABC Travel', '0912 345 678'],
    uncertainties: [],
    ...overrides,
  }
}

const OPTIONS: CheckOptions = { markup: { mode: 'none' }, hiddenNames: [], today: '2026-12-10', jobRef: 'việc test', fileNames: ['tour-dai-loan.docx'] }

describe('text helpers', () => {
  it('keeps table rows on one line and cell paragraphs together', () => {
    const html = '<table><tr><td><p>03/11/2026</p><p>10/11/2026</p></td><td><p><strong>14.990.000đ</strong></p></td></tr></table><p>Hết&nbsp;bảng</p>'
    expect(htmlToPlainText(html)).toBe('03/11/2026 / 10/11/2026 | 14.990.000đ\n\nHết bảng')
  })
  it('normalizes dashes, case and spaces for searching', () => {
    expect(normalizeForSearch('HÀ NỘI – CAO  HÙNG')).toBe('hà nội - cao hùng')
  })
  it('makes ASCII storage names', () => {
    expect(safeStorageName('Chương trình Huế (1).DOCX')).toBe('chuong-trinh-hue-1.docx')
  })
})

describe('quotes, prices and dates', () => {
  const corpus = buildCorpus(SOURCES)
  it('finds quotes that are in the file, ignoring case, accents and table separators', () => {
    expect(verifyQuote('02/03/2027 / 16/03/2027 | 16.490.000đ', corpus)).toBe('found')
    expect(verifyQuote('tháng 3: 16.490.000đ', corpus)).toBe('not_found')
    expect(verifyQuote(null, corpus)).toBe('missing')
    expect(verifyQuote('abc', buildCorpus([{ name: 'poster.jpg', kind: 'image', text: '' }]))).toBe('unverifiable')
  })
  it('reads prices written in different ways', () => {
    expect(priceInQuote(16_490_000, '16.490.000đ')).toBe(true)
    expect(priceInQuote(16_490_000, 'Giá 16,490,000 VNĐ')).toBe(true)
    expect(priceInQuote(14_990_000, '14,99 triệu')).toBe(true)
    expect(priceInQuote(16_490_000, '14.990.000đ')).toBe(false)
  })
  it('sees the day and month in a quote', () => {
    expect(dateInQuote('2027-03-16', '02/03/2027 / 16/03/2027')).toBe(true)
    expect(dateInQuote('2027-03-05', 'ngày 5 tháng 3')).toBe(true)
    expect(dateInQuote('2027-03-17', '02/03/2027 / 16/03/2027')).toBe(false)
  })
})

describe('markup (added by code, never by the model)', () => {
  it('uses the Đà Nẵng table by number of days', () => {
    expect(markupFor(DA_NANG_MARKUP, 1)).toBe(150_000)
    expect(markupFor(DA_NANG_MARKUP, 3)).toBe(350_000)
    expect(markupFor(DA_NANG_MARKUP, 7)).toBe(550_000)
    expect(markupFor({ mode: 'fixed', amount: 200_000 }, 4)).toBe(200_000)
    expect(markupFor({ mode: 'none' }, 4)).toBe(0)
  })
  it('adds markup to adult/child/infant and hotel-class prices, not to the single supplement', () => {
    const t = tour({
      durationDays: 2,
      durationNights: 1,
      itinerary: [day(1), day(2)],
      priceOptions: [{ label: 'Khách sạn 3 sao', priceAdult: 1_000_000, note: null, priceQuote: '1.000.000' }],
      departures: [{ ...tour().departures[0], priceChild: 500_000 }],
    })
    const out = toImportTour(t, { ...OPTIONS, markup: DA_NANG_MARKUP }) as { departures: { priceAdult: number; priceChild: number; singleSupplement: number }[]; priceOptions: { priceAdult: number }[]; internalNote: string }
    expect(out.departures[0].priceAdult).toBe(16_740_000)
    expect(out.departures[0].priceChild).toBe(750_000)
    expect(out.departures[0].singleSupplement).toBe(4_000_000)
    expect(out.priceOptions[0].priceAdult).toBe(1_250_000)
    expect(out.internalNote).toContain('+250.000đ')
    expect(out.internalNote).toContain('ABC Travel')
  })
})

describe('checkExtraction', () => {
  it('turns a clean draft into a valid import file with no red flag', () => {
    const result = checkExtraction({ tours: [tour()], fileNote: null }, SOURCES, [], OPTIONS)
    expect(result.file.tours).toHaveLength(1)
    expect(importTourSchema.safeParse(result.rawTours[0]).success).toBe(true)
    expect(countFlags(result.flags).red).toBe(0)
    expect(result.file.tours[0].internalNote).toContain('tour-dai-loan.docx')
    expect(result.quoteCheck).toBe('text')
  })
  it('flags a price the file does not show', () => {
    const t = tour()
    t.departures[0] = { ...t.departures[0], priceAdult: 15_490_000 }
    const result = checkExtraction({ tours: [t], fileNote: null }, SOURCES, [], OPTIONS)
    expect(result.flags.some((f) => f.level === 'red' && f.message.includes('15.490.000'))).toBe(true)
  })
  it('flags a made-up quote', () => {
    const t = tour()
    t.departures[1] = { ...t.departures[1], dateQuote: 'Khởi hành 16/03/2027 hàng tuần' }
    const result = checkExtraction({ tours: [t], fileNote: null }, SOURCES, [], OPTIONS)
    expect(result.flags.some((f) => f.level === 'red' && f.message.includes('không có trong file'))).toBe(true)
  })
  it('blocks supplier phones, links, hidden names and internal words in customer text', () => {
    const t = tour({
      summary: 'Land tour của ABC Travel, gọi 0912 345 678 hoặc xem abctravel.vn',
      highlights: ['Hotline Minh Việt 0934 368 132'],
    })
    const result = checkExtraction({ tours: [t], fileNote: null }, SOURCES, [], { ...OPTIONS, hiddenNames: ['ABC Travel'] })
    const reds = result.flags.filter((f) => f.level === 'red').map((f) => f.message)
    expect(reds.some((m) => m.includes('0912 345 678'))).toBe(true)
    expect(reds.some((m) => m.includes('abctravel.vn'))).toBe(true)
    expect(reds.some((m) => m.includes('ABC Travel'))).toBe(true)
    expect(reds.some((m) => m.includes('land tour'))).toBe(true)
    expect(reds.some((m) => m.includes('0934'))).toBe(false)
  })
  it('requires a markup when the file holds partner prices', () => {
    const result = checkExtraction({ tours: [tour({ priceKind: 'PARTNER' })], fileNote: null }, SOURCES, [], OPTIONS)
    expect(result.flags.some((f) => f.level === 'red' && f.field === 'Giá')).toBe(true)
    const withMarkup = checkExtraction({ tours: [tour({ priceKind: 'PARTNER' })], fileNote: null }, SOURCES, [], { ...OPTIONS, markup: { mode: 'fixed', amount: 300_000 } })
    expect(withMarkup.flags.some((f) => f.level === 'red' && f.field === 'Giá')).toBe(false)
  })
  it('drops past dates and treats a guessed year as information (owner rules 14/12/2026)', () => {
    const t = tour({ itinerary: [day(1), day(2)] })
    t.departures[0] = { ...t.departures[0], departureDate: '2026-11-03', dateQuote: '03/11/2027 / 10/11/2027' }
    t.departures[1] = { ...t.departures[1], yearAssumed: true }
    const result = checkExtraction({ tours: [t], fileNote: null }, SOURCES, [], OPTIONS)
    const info = result.flags.filter((f) => f.level === 'info').map((f) => f.message)
    const yellows = result.flags.filter((f) => f.level === 'yellow').map((f) => f.message)
    expect(info.some((m) => m.includes('Đã bỏ 1 ngày đã qua: 2026-11-03'))).toBe(true)
    expect(info.some((m) => m.includes('lấy lần gần nhất'))).toBe(true)
    expect(yellows.some((m) => m.includes('năm'))).toBe(false)
    expect(yellows.some((m) => m.includes('Lịch trình có 2 ngày'))).toBe(true)
    expect(result.file.tours[0].departures.map((d) => d.departureDate)).toEqual(['2027-03-16'])
  })
  it('never asks about the price kind: prices in a supplier programme are retail', () => {
    const result = checkExtraction({ tours: [tour({ priceKind: 'UNKNOWN' })], fileNote: null }, SOURCES, [], OPTIONS)
    expect(result.flags.some((f) => f.field === 'Loại giá')).toBe(false)
  })
  it('fills the return date as departure + days − 1', () => {
    const result = checkExtraction({ tours: [tour()], fileNote: null }, SOURCES, [], OPTIONS)
    expect(result.file.tours[0].departures[0].returnDate).toBe('2027-03-06')
  })
  it('turns child / infant percentages into prices, rounded up to 1.000đ, and states the age rule', () => {
    const t = tour({ childPercent: 90, infantPercent: 25, percentQuote: '16.490.000đ | 90% | 25%' })
    const result = checkExtraction({ tours: [t], fileNote: null }, SOURCES, [], OPTIONS)
    const d = result.file.tours[0].departures[0]
    expect(d.priceChild).toBe(14_841_000)
    expect(d.priceInfant).toBe(4_123_000)
    expect(result.file.tours[0].childPolicy).toContain(AGE_AT_DEPARTURE_RULE)
    expect(AGE_AT_DEPARTURE_RULE).toMatch(/^Tuổi của trẻ được tính theo ngày khởi hành của đoàn, không phải ngày đặt tour\. Ví dụ:/)
    expect(result.flags.filter((f) => f.level === 'red')).toHaveLength(0)
    expect(percentOf(13_990_000, 20)).toBe(2_798_000)
    expect(percentOf(12_345_678, 90)).toBe(11_112_000)
    expect(result.file.tours[0]).toMatchObject({ childPercent: 90, infantPercent: 25 })
  })
  it('keeps the spec card and the sights of each day, drops what the file does not say', () => {
    const base = tour()
    const t = tour({
      spec: { hotels: [{ name: 'Khách sạn A 4 sao trung tâm', stars: 4, area: 'CENTER' }], mainMeals: 9, specialtyMeals: [], shoppingStops: 0, shoppingNote: 'Không vào điểm mua sắm', freeSessions: null, directFlight: true, tipNote: null },
      itinerary: base.itinerary.map((d, i) => (i === 0 ? { ...d, sights: [{ name: 'Đỉnh Victoria', entry: 'TICKET' as const }, { name: 'Đại lộ Ngôi sao', entry: null }] } : d)),
    })
    const out = checkExtraction({ tours: [t], fileNote: null }, SOURCES, [], OPTIONS).file.tours[0]
    expect(out.spec).toEqual({ hotels: [{ name: 'Khách sạn A 4 sao trung tâm', stars: 4, area: 'CENTER' }], mainMeals: 9, shoppingStops: 0, shoppingNote: 'Không vào điểm mua sắm', directFlight: true })
    expect(out.itinerary[0].sights).toEqual([{ name: 'Đỉnh Victoria', entry: 'TICKET' }, { name: 'Đại lộ Ngôi sao' }])
  })
  it('reads the tip per day for guide and driver, keeps a known currency only', () => {
    const spec = { hotels: [], mainMeals: null, specialtyMeals: [], shoppingStops: null, shoppingNote: null, freeSessions: null, directFlight: null, tipNote: null }
    const read = (extra: Record<string, unknown>) =>
      checkExtraction({ tours: [tour({ spec: { ...spec, ...extra } })], fileNote: null }, SOURCES, [], OPTIONS).file.tours[0].spec
    expect(read({ tipMode: 'REQUIRED', tipGuidePerDay: 3, tipDriverPerDay: 2, tipCurrency: 'usd' })).toEqual({ tipMode: 'REQUIRED', tipGuidePerDay: 3, tipDriverPerDay: 2, tipCurrency: 'USD' })
    expect(read({ tipMode: 'VOLUNTARY', tipTotalPerDay: -5, tipCurrency: 'XYZ' })).toEqual({ tipMode: 'VOLUNTARY' })
    expect(read({ tipIncluded: true })).toEqual({ tipMode: 'INCLUDED' })
  })
  it('refuses a percentage that is not in the quoted text', () => {
    const t = tour({ childPercent: 80, infantPercent: null, percentQuote: '16.490.000đ | 90% | 25%' })
    const result = checkExtraction({ tours: [t], fileNote: null }, SOURCES, [], OPTIONS)
    expect(result.flags.some((f) => f.level === 'red' && f.message.includes('80%'))).toBe(true)
  })
  it('marks departures that fall in a Lễ/Tết window', () => {
    const t = tour()
    t.departures[0] = { ...t.departures[0], departureDate: '2027-02-08' }
    const result = checkExtraction({ tours: [t], fileNote: null }, SOURCES, [], OPTIONS)
    expect(result.flags.some((f) => f.level === 'info' && f.message.includes('Tết Âm lịch 2027'))).toBe(true)
  })
  it('never plans to edit a tour that is on the website', () => {
    const published = { id: 't1', slug: 'dai-loan-5n4d-cao-hung-dai-trung-dai-bac', market: 'INTERNATIONAL' as const, name: 'Đài Loan', status: 'PUBLISHED' as const }
    const result = checkExtraction({ tours: [tour()], fileNote: null }, SOURCES, [published], OPTIONS)
    expect(result.matches[0].existing?.id).toBe('t1')
    expect(result.flags.some((f) => f.level === 'info' && f.message.includes('KHÔNG bị sửa'))).toBe(true)
  })
  it('asks for checking by eye when the file is a picture', () => {
    const result = checkExtraction({ tours: [tour()], fileNote: null }, [{ name: 'poster.jpg', kind: 'image', text: '' }], [], OPTIONS)
    expect(result.quoteCheck).toBe('none')
    expect(result.flags.some((f) => f.field === 'File gốc')).toBe(true)
    expect(result.flags.filter((f) => f.level === 'red')).toHaveLength(0)
  })
  it('reports a file without any tour', () => {
    const result = checkExtraction({ tours: [], fileNote: 'Ảnh hộ chiếu mẫu' }, SOURCES, [], OPTIONS)
    expect(result.flags[0]).toMatchObject({ level: 'red', message: 'Ảnh hộ chiếu mẫu' })
  })
  it('accepts what the AI schema accepts', () => {
    expect(aiExtractionSchema.safeParse({ tours: [tour()], fileNote: null }).success).toBe(true)
  })
})

describe('accuracy against hand-entered tours', () => {
  const taiwan = groupToursSeed.find((t) => t.slug === 'dai-loan-cao-hung-dai-trung-dai-bac')!
  it('finds the matching hand-entered tour and scores a perfect copy at 100%', () => {
    const draft = importTourSchema.parse({ ...taiwan, slug: undefined })
    expect(bestMatch(draft, groupToursSeed)?.id).toBe(taiwan.id)
    const result = compareWithExisting(draft, taiwan)
    expect(result.score).toBe(1)
    expect(result.dates.matched).toBe(taiwan.departures.length)
  })
  it('counts wrong prices and missing dates', () => {
    const draft = importTourSchema.parse({
      ...taiwan,
      slug: undefined,
      departures: taiwan.departures.slice(1).map((d, i) => (i === 0 ? { ...d, priceAdult: (d.priceAdult ?? 0) + 1_000_000 } : d)),
    })
    const result = compareWithExisting(draft, taiwan)
    expect(result.dates.missing).toEqual([taiwan.departures[0].departureDate])
    expect(result.prices.wrong).toHaveLength(1)
    expect(result.score).toBeLessThan(1)
    const summary = summarizeAccuracy([{ jobId: 'j', files: 'f', draftName: 'd', expectedName: 'e', comparison: result, red: 0, yellow: 0, costUsd: 0.1 }])
    expect(summary.datesMatched).toBe(taiwan.departures.length - 1)
    expect(summary.pricesCompared - summary.pricesMatched).toBe(1)
  })
})

describe('job model', () => {
  it('uses Việt Nam time for today and the budget month', () => {
    expect(vietnamToday(new Date('2026-12-31T18:00:00Z'))).toBe('2027-01-01')
    expect(vietnamMonthStart(new Date('2026-12-31T18:00:00Z'))).toBe('2026-12-31T17:00:00.000Z')
  })
  it('fills option defaults and keys flags stably', () => {
    expect(jobOptionsSchema.parse({})).toMatchObject({ hiddenNames: [], markup: { mode: 'none' }, acknowledged: [] })
    expect(flagKey({ level: 'red', tour: 0, field: 'Giá', message: 'x' })).toBe('0|Giá|x')
  })
})

describe('Lễ/Tết windows', () => {
  it('knows Tết Đinh Mùi 2027 and the fixed holidays', async () => {
    const { holidayOf, upcomingHolidayWindows } = await import('@/lib/group-tours/holidays')
    expect(holidayOf('2027-02-04')?.id).toBe('tet-am-2027')
    expect(holidayOf('2027-02-12')).toBeNull()
    expect(holidayOf('2027-01-01')?.id).toBe('tet-duong-2027')
    expect(holidayOf('2026-12-31')?.id).toBe('tet-duong-2027')
    expect(holidayOf('2027-04-30')?.id).toBe('30-4-2027')
    expect(holidayOf('2027-09-02')?.id).toBe('2-9-2027')
    expect(holidayOf('2027-03-16')).toBeNull()
    const ids = upcomingHolidayWindows('2026-12-14').map((w) => w.id)
    expect(ids[0]).toBe('tet-duong-2027')
    expect(ids).toContain('tet-am-2027')
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('readBeforeRules', () => {
  it('flags a draft read before the rules changed, not one read after', async () => {
    const { readBeforeRules } = await import('@/lib/ai-import/group-tours/rules-version')
    expect(readBeforeRules('2026-12-14T03:10:16Z', '2026-12-14T04:25:22Z')).toBe(true)
    expect(readBeforeRules('2026-12-14T05:00:00Z', '2026-12-14T04:25:22Z')).toBe(false)
    expect(readBeforeRules('', '2026-12-14T04:25:22Z')).toBe(false)
  })
})

describe('quà tặng đặc biệt và số bữa chính (owner 14/12/2026)', () => {
  const spec = { hotels: [], mainMeals: null, specialtyMeals: [], shoppingStops: null, shoppingNote: null, freeSessions: null, directFlight: null, tipNote: null }
  const run = (extra: Record<string, unknown>) => checkExtraction({ tours: [tour({ spec: { ...spec, ...extra } as AiTour['spec'] })], fileNote: null }, SOURCES, [], OPTIONS)
  it('keeps a gift quoted from the file, without the quote', () => {
    const r = run({ gifts: [{ kind: 'MEAL', title: 'Bữa tối tại Cao Hùng', text: null, day: 1, quote: 'NGÀY 1: | HÀ NỘI – CAO HÙNG | (Ăn trưa, tối)' }] })
    expect(r.file.tours[0].spec?.gifts).toEqual([{ kind: 'MEAL', title: 'Bữa tối tại Cao Hùng', day: 1 }])
    expect(r.flags.filter((f) => f.field.startsWith('Quà tặng'))).toEqual([])
  })
  it('flags a gift whose quote is not in the file (AI may have invented it)', () => {
    const r = run({ gifts: [{ kind: 'SHOW', title: 'Show Thiên Cổ Tình', text: null, day: null, quote: 'Tặng vé xem show Thiên Cổ Tình' }] })
    expect(r.flags.find((f) => f.field.startsWith('Quà tặng 1'))).toMatchObject({ level: 'red', kind: 'wrong' })
  })
  it('recounts main meals from each day and flags a mismatch', () => {
    // 5 ngày "Sáng, trưa, tối" = 10 bữa chính (trưa + tối).
    expect(run({ mainMeals: 9 }).flags.find((f) => f.field === 'Số bữa chính')).toMatchObject({ level: 'yellow', kind: 'check' })
    expect(run({ mainMeals: 10 }).flags.find((f) => f.field === 'Số bữa chính')).toBeUndefined()
    expect(run({}).flags.find((f) => f.field === 'Số bữa chính')).toMatchObject({ level: 'info' })
  })
  it('scans gift text for supplier phone numbers', () => {
    const r = run({ gifts: [{ kind: 'OTHER', title: 'Sim 4G, gọi 0912 345 678', text: null, day: null, quote: null }] })
    expect(r.flags.some((f) => f.kind === 'leak' && f.field.startsWith('Quà tặng'))).toBe(true)
  })
})
