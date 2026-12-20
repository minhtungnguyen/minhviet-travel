import { describe, expect, it } from 'vitest'
import { aiHotelExtractionSchema, type AiHotel } from '@/lib/ai-import/hotels/ai-schema'
import {
  checkHotelExtraction,
  findExistingHotel,
  matchArea,
  normalizeHotelName,
  proposeSupplier,
  starInQuote,
  suggestSupplierCode,
  timeInQuote,
  toHotelDraft,
  type HotelFlag,
} from '@/lib/ai-import/hotels/checks'
import { applyFields, compareFields, hotelLikeOf, verifyHotelFields, type HotelLike } from '@/lib/ai-import/hotels/fields'
import { hotelGate } from '@/lib/ai-import/hotels/decide'
import { checkWebsiteUrl, isPublicAddress, pageToText } from '@/lib/ai-import/hotels/url-guard'
import { flagKey } from '@/lib/ai-import/job-model'
import { emptyHotelSpec, findMoneyText } from '@/lib/showroom/hotel-spec'
import type { SourceText } from '@/lib/ai-import/group-tours/checks'

// Fake hotel, fake file text (never the owner's real TA files).
const FILE: SourceText = {
  name: 'hop-dong-ta-2027.pdf',
  kind: 'pdf',
  text: [
    'HỢP ĐỒNG TA 2027 - Khách sạn Đồi Mây Sa Pa',
    'Bên A: Công ty TNHH Đồi Mây Sa Pa - MST 5300123456',
    'Khách sạn tiêu chuẩn 4 sao, tổng 120 phòng',
    'Deluxe Valley 32m2 | 1 King hoặc 2 Twin | 40 phòng',
    'Check-in: 2:00 PM / Check-out: 12:00 PM',
    'Trẻ em dưới 6 tuổi miễn phí ngủ chung giường bố mẹ',
    'Áp dụng từ 01/01/2027 đến 31/12/2027',
  ].join('\n'),
}

function aiHotel(over: Partial<AiHotel> = {}): AiHotel {
  return {
    name: 'Khách sạn Đồi Mây Sa Pa',
    nameQuote: 'Khách sạn Đồi Mây Sa Pa',
    propertyType: 'hotel',
    starRating: 4,
    starQuote: 'Khách sạn tiêu chuẩn 4 sao',
    brand: null,
    areaHint: 'Sa Pa, Lào Cai',
    address: null,
    transferNote: null,
    officialWebsite: 'doimaysapa.vn',
    totalRooms: 120,
    totalRoomsQuote: 'tổng 120 phòng',
    buildingNote: null,
    openedYear: null,
    renovatedYear: null,
    yearQuote: null,
    beachAccess: 'NONE',
    distances: [],
    rooms: [
      { name: 'Deluxe Valley', sizeMin: 32, sizeMax: 32, beds: '1 giường King hoặc 2 giường đơn', occupancy: ['2 người lớn + 1 trẻ em'], maxChildAge: 5, extraBed: true, view: 'VALLEY', balcony: true, bathtub: null, connecting: null, count: 40, note: null, quote: 'Deluxe Valley 32m2 | 1 King hoặc 2 Twin | 40 phòng' },
    ],
    roomIncludes: ['Ăn sáng buffet'],
    breakfast: 'BUFFET',
    outlets: [],
    eventsCatering: [],
    pools: [],
    amenityKeys: ['WIFI', 'ELEVATOR', 'SAUNA'],
    otherAmenities: ['Xông hơi'],
    policies: {
      checkIn: '14:00',
      checkOut: '12:00',
      checkQuote: 'Check-in: 2:00 PM / Check-out: 12:00 PM',
      earlyLate: null,
      childAgeBasis: 'BIRTH_DATE',
      childBands: [{ fromAge: 0, toAge: 5, rule: 'Miễn phí khi ngủ chung giường bố mẹ', quote: 'Trẻ em dưới 6 tuổi miễn phí ngủ chung giường bố mẹ' }],
      extraBed: null,
      cancellation: null,
      documents: null,
      pets: null,
      smoking: null,
    },
    meetingRooms: [],
    teamBuilding: null,
    suitableFor: ['FAMILY'],
    tagline: 'Khách sạn nhìn thung lũng Mường Hoa',
    summary: 'Khách sạn 120 phòng ở trung tâm Sa Pa, phòng nhìn thung lũng.',
    description: 'Đoạn 1.\n\nĐoạn 2.',
    highlights: [{ title: 'Phòng nhìn thung lũng', text: 'Hạng Deluxe Valley có ban công.' }],
    contractParty: { name: 'Công ty TNHH Đồi Mây Sa Pa', taxCode: '5300123456', quote: 'Bên A: Công ty TNHH Đồi Mây Sa Pa - MST 5300123456' },
    validFrom: '2027-01-01',
    validTo: '2027-12-31',
    validQuote: 'Áp dụng từ 01/01/2027 đến 31/12/2027',
    priceTablesFound: true,
    otherServices: [],
    supplierMentions: ['Phòng kinh doanh 0912 345 678'],
    uncertainties: [],
    ...over,
  }
}

const REFS = {
  hotels: [{ id: 'h1', name: 'Sapa Highland Resort & Spa', slug: 'sapa-highland', status: 'DRAFT' as const, areaId: 'a-sapa' }],
  areas: [
    { id: 'a-sapa', name: 'Sa Pa', region: 'Miền Bắc' },
    { id: 'a-hl', name: 'Hạ Long', region: 'Miền Bắc' },
  ],
  suppliers: [{ id: 's1', code: 'DSV', fullName: 'Công ty TNHH Di Sản Việt', shortName: 'Di Sản Việt' }],
}
const OPTIONS = { today: '2026-12-15', hiddenNames: [] }

const run = (hotel: AiHotel, sources: SourceText[] = [FILE]) => checkHotelExtraction({ hotels: [hotel], fileNote: null }, sources, REFS, OPTIONS)
const messages = (flags: HotelFlag[]) => flags.map((f) => `${f.kind ?? f.level}:${f.field}:${f.message}`)

describe('AI answer → hotel draft', () => {
  it('maps choice fields, drops unknown values and keeps stars from the file as "Theo tài liệu"', () => {
    const { draft, unknown } = toHotelDraft(aiHotel())
    expect(draft.propertyType).toBe('HOTEL')
    expect(draft.starBasis).toBe('SUPPLIER')
    expect(draft.spec.amenityKeys).toEqual(['WIFI', 'ELEVATOR'])
    expect(draft.spec.rooms[0]).toMatchObject({ name: 'Deluxe Valley', sizeMin: 32, sizeMax: 32, view: 'VALLEY', count: 40 })
    expect(draft.sources).toEqual([{ label: 'Website chính thức', url: 'https://doimaysapa.vn/' }])
    expect(draft.slug).toBe('khach-san-doi-may-sa-pa')
    expect(unknown).toEqual([])
    expect(toHotelDraft(aiHotel({ beachAccess: 'GẦN BIỂN' })).unknown[0]).toMatchObject({ key: 'spec.beachAccess' })
  })

  it('stars without a quote stay hidden on the web (UNVERIFIED)', () => {
    expect(toHotelDraft(aiHotel({ starQuote: null })).draft.starBasis).toBe('UNVERIFIED')
  })

  it('the prompt schema accepts a full answer', () => {
    expect(aiHotelExtractionSchema.safeParse({ hotels: [aiHotel()], fileNote: null }).success).toBe(true)
  })
})

describe('hotel checks', () => {
  it('a clean file has no red flag and finds area, supplier proposal and price-table note', () => {
    const result = run(aiHotel())
    expect(result.flags.filter((f) => f.level === 'red')).toEqual([])
    const item = result.rawItems[0]
    expect(item.areaId).toBe('a-sapa')
    expect(item.supplierHits).toEqual([])
    expect(item.supplierProposal).toMatchObject({ fullName: 'Công ty TNHH Đồi Mây Sa Pa', taxCode: '5300123456', relation: 'DIRECT' })
    expect(messages(result.flags).some((m) => m.includes('giá KHÔNG đưa lên web'))).toBe(true)
  })

  it('any money in public text is a leak tied to its box', () => {
    const result = run(aiHotel({ summary: 'Phụ thu trẻ em 350.000đ/đêm' }))
    const leak = result.flags.find((f) => f.kind === 'leak')
    expect(leak).toMatchObject({ key: 'summary', level: 'red' })
  })

  it('phone numbers and agent names are caught', () => {
    const result = run(aiHotel({ description: 'Liên hệ 0912 345 678 để đặt phòng', policies: { ...aiHotel().policies, cancellation: 'Báo Phòng kinh doanh 0912 345 678' } }))
    expect(result.flags.filter((f) => f.kind === 'leak' && /điện thoại/.test(f.message)).map((f) => f.key)).toEqual(['description', 'policies.cancellation'])
  })

  it('a number missing from its quote or a quote not in the file is "may be wrong"', () => {
    const wrongRooms = run(aiHotel({ totalRooms: 210 }))
    expect(wrongRooms.flags.find((f) => f.key === 'spec.totalRooms')).toMatchObject({ kind: 'wrong' })
    const invented = run(aiHotel({ starQuote: 'Five-star luxury resort' }))
    expect(invented.flags.find((f) => f.key === 'stars')).toMatchObject({ kind: 'wrong' })
  })

  it('check-in time must be in its quote', () => {
    expect(run(aiHotel()).flags.some((f) => f.key?.startsWith('policies.check') && f.level === 'red')).toBe(false)
    const result = run(aiHotel({ policies: { ...aiHotel().policies, checkIn: '15:00' } }))
    expect(result.flags.find((f) => f.key === 'policies.checkIn')).toMatchObject({ kind: 'wrong' })
  })

  it('impossible or expired validity is flagged for a person', () => {
    const typo = run(aiHotel({ validFrom: '2028-02-14', validTo: '2027-02-28', validQuote: null }))
    expect(messages(typo.flags).some((m) => m.includes('vô lý'))).toBe(true)
    const old = run(aiHotel({ validFrom: '2026-01-01', validTo: '2026-06-30', validQuote: null }))
    expect(messages(old.flags).some((m) => m.includes('đã hết hạn ngày 30/06/2026'))).toBe(true)
  })

  it('missing parts are "Thiếu trong file", not blocking', () => {
    const result = run(aiHotel({ rooms: [], policies: { ...aiHotel().policies, childBands: [] } }))
    const missing = result.flags.filter((f) => f.kind === 'missing').map((f) => f.key)
    expect(missing).toEqual(expect.arrayContaining(['spec.rooms', 'policies.childBands', 'spec.distances']))
  })

  it('image-only files ask for eye checking', () => {
    const result = run(aiHotel(), [{ name: 'anh.jpg', kind: 'image', text: '' }])
    expect(result.quoteCheck).toBe('none')
    expect(result.flags.filter((f) => f.level === 'red')).toEqual([])
  })

  it('matches an existing hotel by name and an existing supplier by tax code', () => {
    const result = checkHotelExtraction(
      { hotels: [aiHotel({ name: 'SAPA HIGHLAND RESORT', contractParty: { name: 'Cty Di San Viet', taxCode: null, quote: null } })], fileNote: null },
      [FILE],
      REFS,
      OPTIONS,
    )
    expect(result.rawItems[0].match?.id).toBe('h1')
    expect(result.rawItems[0].supplierHits.map((h) => h.id)).toEqual(['s1'])
    expect(result.rawItems[0].supplierProposal).toBeNull()
  })
})

describe('small helpers', () => {
  it('stars and times in quotes', () => {
    expect(starInQuote(5, '5-star beachfront')).toBe(true)
    expect(starInQuote(5, 'Tiêu chuẩn năm sao')).toBe(true)
    expect(starInQuote(4, '5-star')).toBe(false)
    expect(timeInQuote('14:00', 'Check-in: 2:00 PM')).toBe(true)
    expect(timeInQuote('14:00', 'Nhận phòng từ 14h')).toBe(true)
    expect(timeInQuote('12:00', 'check out 12am')).toBe(true)
    expect(timeInQuote('15:00', 'Check-in: 2:00 PM')).toBe(false)
  })

  it('names, areas and supplier codes', () => {
    expect(normalizeHotelName('Sapa Highland Resort & Spa')).toBe('sapa highland')
    expect(findExistingHotel('Khách sạn Mường Thanh', REFS.hotels)).toBeNull()
    expect(matchArea('Vân Đồn, Quảng Ninh', undefined, REFS.areas)).toBeNull()
    expect(matchArea('TP. Hạ Long', undefined, REFS.areas)).toBe('a-hl')
    expect(suggestSupplierCode('Công ty CP An Phú Hưng', ['APH'])).toBe('APH2')
    expect(proposeSupplier({ name: 'Công ty CP Du lịch An Phú Hưng', taxCode: '12' }, 'Bamboo Sapa Hotel', []).relation).toBe('AGENT')
  })
})

const existing = (over: Partial<HotelLike> = {}): HotelLike => ({ summary: 'Tóm tắt cũ', location: {}, amenities: [], sources: [], spec: { ...emptyHotelSpec(), totalRooms: 100 }, ...over })

describe('fill an existing hotel (owner Q2)', () => {
  const draft = toHotelDraft(aiHotel()).draft

  it('empty boxes are ticked, different boxes are shown, AI text is never pre-ticked', () => {
    const rows = compareFields(draft, existing())
    const row = (key: string) => rows.find((r) => r.key === key)!
    expect(row('spec.rooms')).toMatchObject({ state: 'empty', defaultOn: true })
    expect(row('spec.totalRooms')).toMatchObject({ state: 'differs', defaultOn: false, current: '100', proposed: '120' })
    expect(row('summary')).toMatchObject({ state: 'differs', aiWritten: true, defaultOn: false })
    expect(row('description')).toMatchObject({ state: 'empty', aiWritten: true, defaultOn: false })
    expect(row('spec.brand')).toMatchObject({ state: 'nothing', defaultOn: false })
  })

  it('a new hotel takes everything the AI found', () => {
    const rows = compareFields(draft, null)
    expect(rows.find((r) => r.key === 'description')?.defaultOn).toBe(true)
  })

  it('applies only the chosen boxes and the check after import compares them', () => {
    const before = existing()
    const after = applyFields(before, draft, ['spec.rooms', 'policies.checkIn', 'officialWebsite'])
    expect(after.spec.rooms).toHaveLength(1)
    expect(after.spec.totalRooms).toBe(100)
    expect(after.spec.policies.checkIn).toBe('14:00')
    expect(after.spec.policies.checkOut).toBeUndefined()
    expect(after.sources).toEqual([{ label: 'Website chính thức', url: 'https://doimaysapa.vn/' }])
    expect(before.spec.rooms).toEqual([])
    expect(verifyHotelFields(after, hotelLikeOf(after), ['spec.rooms', 'policies.checkIn']).ok).toBe(true)
    const lost = verifyHotelFields(after, hotelLikeOf({ ...after, spec: { ...after.spec, rooms: [] } }), ['spec.rooms'])
    expect(lost.mismatches[0]).toMatchObject({ field: 'Hạng phòng' })
  })
})

describe('hotel gate', () => {
  it('a leak blocks only while its box is kept; ticks are needed for the rest', () => {
    const result = run(aiHotel({ summary: 'Giá chỉ từ 1.200.000đ' }))
    const item = result.rawItems[0]
    const keys = compareFields(item.draft, null).filter((r) => r.defaultOn).map((r) => r.key)
    const withLeak = hotelGate({ index: 0, flags: result.flags, acknowledged: [], item, decision: { mode: 'create_draft', keys, areaId: 'a-sapa' } })
    expect(withLeak.ok).toBe(false)
    expect(withLeak.reason).toMatch(/lộ giá/)
    const noSummary = keys.filter((k) => k !== 'summary')
    const ticks = result.flags.filter((f) => f.kind === 'check' || f.kind === 'wrong').map(flagKey)
    expect(hotelGate({ index: 0, flags: result.flags, acknowledged: ticks, item, decision: { mode: 'create_draft', keys: noSummary, areaId: 'a-sapa' } }).ok).toBe(true)
    expect(hotelGate({ index: 0, flags: result.flags, acknowledged: ticks, item, decision: { mode: 'create_draft', keys: noSummary, areaId: null } }).reason).toMatch(/vùng/)
    expect(hotelGate({ index: 0, flags: result.flags, acknowledged: ticks, item, decision: { mode: 'fill_existing', keys: [], targetId: 'h1' } }).reason).toMatch(/Chưa chọn ô/)
  })
})

describe('official website link', () => {
  it('accepts public pages only', () => {
    expect(checkWebsiteUrl('www.khachsan.vn/gioi-thieu').ok).toBe(true)
    for (const bad of ['http://localhost:3000', 'http://127.0.0.1/', 'http://10.0.0.5', 'http://169.254.169.254/latest', 'ftp://a.com', 'http://user:pw@a.com', 'http://a.com:8080', 'http://intranet']) {
      expect(checkWebsiteUrl(bad).ok, bad).toBe(false)
    }
    expect(isPublicAddress('8.8.8.8')).toBe(true)
    expect(isPublicAddress('192.168.1.10')).toBe(false)
    expect(isPublicAddress('::ffff:10.0.0.1')).toBe(false)
    expect(isPublicAddress('fd00::1')).toBe(false)
    expect(isPublicAddress('2606:4700::1111')).toBe(true)
  })

  it('page text drops scripts and menus', () => {
    const text = pageToText('<html><head><title>KS Đồi Mây</title><script>var a=1</script></head><body><nav>Menu</nav><h1>Giới thiệu</h1><p>120 phòng</p><footer>©</footer></body></html>')
    expect(text).toBe('KS Đồi Mây\nGiới thiệu\n120 phòng')
  })
})

describe('page text keeps the header', () => {
  it('does not mistake <header> for <head>', () => {
    const text = pageToText('<html><head><title>T</title></head><body><header><h1>Đồi Mây Resort</h1></header><p>Có hồ bơi</p></body></html>')
    expect(text).toBe('T\nĐồi Mây Resort\nCó hồ bơi')
  })
})

// Shapes seen in the first 20 real hotel files (15–19/12/2026), with fake values.
describe('real-file shapes do not raise false alarms', () => {
  const table: SourceText = {
    name: 'bang-gia.pdf',
    kind: 'pdf',
    text: [
      'Loại phòng        Diện tích   Số lượng   Sức chứa',
      'Deluxe Valley      32m2        40         2A + 1C',
      'Villa Đồi          65m2        04         3A + 1C',
      'Check-in time is from 14:00 hours.',
      'Late check-out policy applies.',
      'Check-out time is 12:00 hours.',
      'Trẻ em dưới 05 tuổi miễn phí',
      'Trẻ em từ 05 đến 10 tuổi phụ thu',
      'Trẻ em từ 0 đến 5.99 tuổi miễn phí ăn sáng',
      'Thời gian nhận phòng là từ sau 02h00 chiều và trả phòng là trước 12h00 trưa',
      'Trẻ dưới 5 tuổi miễn phí ngủ cùng bố mẹ',
      'Địa chỉ: 132 – 134 Đồng Khởi, Quận 1',
    ].join('\n'),
  }
  const red = (hotel: AiHotel) => checkHotelExtraction({ hotels: [hotel], fileNote: null }, [table], REFS, OPTIONS).flags.filter((f) => f.level === 'red')

  it('reads a number from the rest of the table row and leading zeros', () => {
    const flags = red(
      aiHotel({
        starRating: null,
        starQuote: null,
        totalRooms: null,
        totalRoomsQuote: null,
        rooms: [
          { ...aiHotel().rooms[0], quote: 'Deluxe Valley' },
          { ...aiHotel().rooms[0], name: 'Villa Đồi', sizeMin: 65, sizeMax: 65, count: 4, quote: 'Villa Đồi          65m2' },
        ],
        policies: {
          ...aiHotel().policies,
          checkQuote: 'Check-in time is from 14:00 hours.',
          childBands: [
            { fromAge: 0, toAge: 4, rule: 'Miễn phí', quote: 'Trẻ em dưới 05 tuổi miễn phí' },
            { fromAge: 5, toAge: 10, rule: 'Phụ thu', quote: 'Trẻ em từ 05 đến 10 tuổi phụ thu' },
            { fromAge: 0, toAge: 5, rule: 'Miễn phí ăn sáng', quote: 'Trẻ em từ 0 đến 5.99 tuổi miễn phí ăn sáng' },
            { fromAge: 0, toAge: 4, rule: 'Miễn phí', quote: 'Trẻ dưới5 tuổi miễn phí ngủ cùng bố mẹ' },
          ],
        },
        contractParty: null,
        validFrom: null,
        validTo: null,
        validQuote: null,
        nameQuote: null,
        officialWebsite: null,
      }),
    )
    expect(messages(flags)).toEqual([])
  })

  it('understands "02h00 chiều" and still catches a wrong time', () => {
    expect(timeInQuote('14:00', 'nhận phòng là từ sau 02h00 chiều')).toBe(true)
    expect(timeInQuote('12:00', 'trả phòng là trước 12h00 trưa')).toBe(true)
    expect(timeInQuote('06:00', 'nhận phòng sớm sau 6h sáng')).toBe(true)
    expect(timeInQuote('15:00', 'nhận phòng là từ sau 02h00 chiều')).toBe(false)
  })

  it('still flags a number that is nowhere near the quote', () => {
    const flags = red(aiHotel({ rooms: [{ ...aiHotel().rooms[0], sizeMin: 45, sizeMax: 45, quote: 'Deluxe Valley' }] }))
    expect(messages(flags).some((m) => m.includes('Không thấy số 45'))).toBe(true)
  })

  it('a street called Đồng Khởi is not money, "500.000 đồng" still is', () => {
    expect(findMoneyText({ address: '132 – 134 Đồng Khởi, Quận 1' })).toBeNull()
    expect(findMoneyText({ note: 'phụ thu 500.000 đồng' })).not.toBeNull()
    expect(findMoneyText({ note: 'PHỤ THU 500.000 ĐỒNG' })).not.toBeNull()
  })
})
