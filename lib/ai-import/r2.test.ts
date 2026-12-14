import { describe, expect, it } from 'vitest'
import { checkExtraction, importGallery, isLibraryImage, flagKind, isTickable, type CheckOptions, type ExistingTourRef, type ImportFlag, type SourceText } from '@/lib/ai-import/group-tours/checks'
import type { AiTour } from '@/lib/ai-import/group-tours/ai-schema'
import { tourGate, writeModeFor } from '@/lib/ai-import/group-tours/decide'
import { verifyImportedTour } from '@/lib/ai-import/group-tours/verify'
import { flagKey } from '@/lib/ai-import/job-model'
import { describeEvent, rowToItem } from '@/lib/ai-import/item-model'
import { buildVerifyMismatchTelegram } from '@/lib/ai-import/ops-alert'
import { importTourSchema, type ImportTour } from '@/lib/group-tours/import-format'
import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'

// AI Import R2 (owner 14/12/2026): decide tour by tour, leak / wrong / missing, post-import check.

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

function run(t: AiTour, options: Partial<CheckOptions> = {}, existing: ExistingTourRef[] = []) {
  return checkExtraction({ tours: [t], fileNote: null }, SOURCES, existing, { ...OPTIONS, ...options })
}
const parsed = (raw: Record<string, unknown>) => importTourSchema.parse(raw)
const ackAll = (flags: ImportFlag[]) => flags.filter(isTickable).map(flagKey)

describe('flag kinds', () => {
  it('marks supplier phone, email, hidden names and internal words as leaks (never ticked)', () => {
    const r = run(tour({ summary: 'Gọi 0912 345 678 hoặc abc@travel.vn, giá net tốt. ABC Travel lo hết.' }), { hiddenNames: ['ABC Travel'] })
    const leaks = r.flags.filter((f) => flagKind(f) === 'leak')
    expect(leaks.map((f) => f.message).join(' | ')).toMatch(/điện thoại.*email|email.*điện thoại/)
    expect(leaks.some((f) => f.message.includes('giá net'))).toBe(true)
    expect(leaks.some((f) => f.message.includes('ABC Travel'))).toBe(true)
    expect(leaks.every((f) => !isTickable(f))).toBe(true)
  })
  it('marks a partner price without markup as a leak', () => {
    const r = run(tour({ priceKind: 'PARTNER' }))
    expect(r.flags.find((f) => f.field === 'Giá' && f.level === 'red')?.kind).toBe('leak')
  })
  it('marks no price / no dates / no programme as missing, a quote not in the file as wrong', () => {
    const noPrice = run(tour({ itinerary: [], departures: [{ ...tour().departures[0], priceAdult: null, priceQuote: null }] }))
    const kinds = noPrice.flags.filter((f) => f.tour === 0).map((f) => `${flagKind(f)}:${f.message}`)
    expect(kinds).toContain('missing:Không có giá: web sẽ hiện "Liên hệ báo giá"')
    expect(kinds).toContain('missing:Chưa có lịch trình từng ngày')
    const wrong = run(tour({ departures: [{ ...tour().departures[0], priceQuote: 'tháng 3: 16.490.000đ' }] }))
    const flag = wrong.flags.find((f) => f.message.includes('không có trong file'))!
    expect(flagKind(flag)).toBe('wrong')
    expect(isTickable(flag)).toBe(true)
  })
  it('reads flags saved before R2 (no kind) by their level', () => {
    expect(flagKind({ level: 'red', tour: 0, field: 'x', message: 'y' })).toBe('wrong')
    expect(flagKind({ level: 'yellow', tour: 0, field: 'x', message: 'y' })).toBe('check')
    expect(flagKind({ level: 'info', tour: 0, field: 'x', message: 'y' })).toBe('info')
  })
})

describe('tourGate: what may be done with one tour', () => {
  const clean = run(tour({ summary: 'Bay thẳng tới Cao Hùng.' }))
  const cleanTour = parsed(clean.rawTours[0])

  it('allows a draft once every tickable flag is ticked; missing parts need no tick', () => {
    const before = tourGate({ index: 0, flags: clean.flags, acknowledged: [], tour: cleanTour, match: null, today: '2026-12-14' })
    const after = tourGate({ index: 0, flags: clean.flags, acknowledged: ackAll(clean.flags), tour: cleanTour, match: null, today: '2026-12-14' })
    expect(after.draft.ok).toBe(true)
    if (before.openTicks.length) expect(before.draft.ok).toBe(false)
    // Supplier files never carry photos (staff add them on the review page): photos are not "missing from the file".
    expect(after.missing.some((m) => m.startsWith('Ảnh'))).toBe(false)
    expect(after.publish.ok).toBe(true)
  })

  it('refuses both draft and publish while a leak is in the text, even if someone ticked it', () => {
    const r = run(tour({ summary: 'Liên hệ 0912 345 678.' }))
    const gate = tourGate({ index: 0, flags: r.flags, acknowledged: r.flags.map(flagKey), tour: parsed(r.rawTours[0]), match: null, today: '2026-12-14' })
    expect(gate.leaks).toHaveLength(1)
    expect(gate.draft).toMatchObject({ ok: false })
    expect(gate.publish).toMatchObject({ ok: false })
  })

  it('lets a ticked "may be wrong" price through as a draft but not as publish-now', () => {
    const r = run(tour({ summary: 'Bay thẳng.', departures: [{ ...tour().departures[0], priceQuote: 'tháng 3: 16.490.000đ' }] }))
    const gate = tourGate({ index: 0, flags: r.flags, acknowledged: ackAll(r.flags), tour: parsed(r.rawTours[0]), match: null, today: '2026-12-14' })
    expect(gate.draft.ok).toBe(true)
    expect(gate.publish.ok).toBe(false)
  })

  it('never publishes a second copy of a tour that is already on the website', () => {
    const live: ExistingTourRef = { id: 't1', slug: 'dai-loan', market: 'INTERNATIONAL', name: 'Đài Loan', status: 'PUBLISHED' }
    const gate = tourGate({ index: 0, flags: clean.flags, acknowledged: ackAll(clean.flags), tour: cleanTour, match: live, today: '2026-12-14' })
    expect(gate.writeMode).toBe('draft_beside_published')
    expect(gate.draft.ok).toBe(true)
    expect(gate.publish.ok).toBe(false)
    expect(writeModeFor({ ...live, status: 'DRAFT' })).toBe('update_draft')
    expect(writeModeFor(null)).toBe('create_draft')
  })

  it('refuses a tour that does not fit the import schema', () => {
    const gate = tourGate({ index: 0, flags: [], acknowledged: [], tour: null, match: null, today: '2026-12-14' })
    expect(gate.draft.ok).toBe(false)
  })

  it('only looks at its own flags and the file-level ones', () => {
    const flags: ImportFlag[] = [
      { level: 'red', kind: 'leak', tour: 1, field: 'summary', message: 'Có email "x@y.z"' },
      { level: 'yellow', tour: null, field: 'File gốc', message: 'File là ảnh' },
    ]
    const gate = tourGate({ index: 0, flags, acknowledged: [], tour: cleanTour, match: null, today: '2026-12-14' })
    expect(gate.leaks).toHaveLength(0)
    expect(gate.openTicks).toHaveLength(1)
  })
})

describe('verifyImportedTour (kiểm tra sau nhập)', () => {
  const expected: ImportTour = parsed(run(tour()).rawTours[0])
  const saved = (patch: Partial<GroupTour> = {}): GroupTour => ({ ...(expected as unknown as GroupTour), id: 't1', status: 'DRAFT', ...patch }) as GroupTour

  it('passes when the saved tour matches (extra older dates are fine)', () => {
    const extra = { ...expected.departures[0], departureDate: '2027-06-01' }
    const r = verifyImportedTour(expected, saved({ departures: [...expected.departures, extra] as GroupTour['departures'] }))
    expect(r.ok).toBe(true)
    expect(r.checked).toBeGreaterThan(5)
  })
  it('catches a changed price, a lost date and a dropped percent column', () => {
    const [first, second] = expected.departures
    const r = verifyImportedTour({ ...expected, childPercent: 90 }, saved({ departures: [{ ...first, priceAdult: 1 }] as GroupTour['departures'], childPercent: undefined }))
    expect(r.ok).toBe(false)
    const fields = r.mismatches.map((m) => m.field)
    expect(fields).toContain(`Ngày đi ${first.departureDate}: giá người lớn`)
    expect(fields).toContain(`Ngày đi ${second.departureDate}`)
    expect(fields).toContain('Phần trăm giá trẻ em')
  })
})

describe('R2 helpers', () => {
  it('reads a decision row', () => {
    const item = rowToItem({ id: 'i1', item_index: 2, status: 'imported', missing_items: ['Ảnh'], accepted_incomplete: true, publish_requested: true, published: true, verify_status: 'ok', target_tour_id: 't1' })
    expect(item).toMatchObject({ index: 2, status: 'imported', acceptedIncomplete: true, missingItems: ['Ảnh'], verifyStatus: 'ok', targetTourId: 't1' })
    expect(rowToItem({ status: 'weird' })).toBeNull()
  })
  it('describes a log line in Vietnamese', () => {
    expect(describeEvent({ id: 1, itemIndex: null, step: 'checks', outcome: 'warning', detail: { tours: 3, red: 2, yellow: 1 }, costUsd: null, actorId: '', createdAt: '' })).toBe('3 tour · 2 cờ đỏ, 1 cờ vàng')
    expect(describeEvent({ id: 2, itemIndex: 0, step: 'verify', outcome: 'ok', detail: { mismatches: 0 }, costUsd: null, actorId: '', createdAt: '' })).toBe('khớp')
  })
  it('builds the "lệch sau khi nhập" Telegram message with escaped text and links', () => {
    const html = buildVerifyMismatchTelegram(
      { jobId: 'j1', tourId: 't1', tourName: 'Đài Loan <5N4Đ>', published: true, mismatches: [{ field: 'Giá', expected: '1đ', got: '2đ' }] },
      'https://minhviettravel.com/',
    )
    expect(html).toContain('Đài Loan &lt;5N4Đ&gt; (ĐÃ ĐĂNG)')
    expect(html).toContain('https://minhviettravel.com/admin/tour-ghep/t1')
    expect(html).toContain('https://minhviettravel.com/admin/nhap-ai/j1')
  })
})

describe('Ảnh tour chọn ở màn hình duyệt (owner 14/12/2026)', () => {
  const LIB = 'https://abc.supabase.co/storage/v1/object/public/media-public/hk/victoria.webp'

  it('accepts only Thư viện ảnh links or site paths', () => {
    expect(isLibraryImage(LIB)).toBe(true)
    expect(isLibraryImage('/images/tour-ghep/hk.jpg')).toBe(true)
    expect(isLibraryImage('//evil.example/a.jpg')).toBe(false)
    expect(isLibraryImage('https://ncc-travel.vn/anh.jpg')).toBe(false)
    expect(isLibraryImage('http://abc.supabase.co/storage/v1/object/public/media-public/a.webp')).toBe(false)
    expect(isLibraryImage('https://abc.supabase.co/storage/v1/object/public/media-private/a.webp')).toBe(false)
  })

  it('carries chosen photos into the imported tour, drops outside links and duplicates, fills empty captions', () => {
    const t = tour({ gallery: [{ src: LIB, alt: '' }, { src: LIB, alt: 'trùng' }, { src: 'https://ncc-travel.vn/anh.jpg', alt: 'x' }] })
    expect(importGallery(t)).toEqual([{ src: LIB, alt: t.name }])
    const r = run(t)
    expect(parsed(r.rawTours[0])?.gallery).toEqual([{ src: LIB, alt: t.name }])
    expect(r.flags.some((f) => f.field === 'Ảnh 3' && flagKind(f) === 'leak')).toBe(true)
  })

  it('scans photo captions like other public text', () => {
    const r = run(tour({ gallery: [{ src: LIB, alt: 'Gọi 0912 345 678' }] }))
    expect(r.flags.some((f) => f.field === 'Ảnh 1: mô tả' && flagKind(f) === 'leak')).toBe(true)
  })
})
