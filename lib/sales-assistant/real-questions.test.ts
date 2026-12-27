import { describe, expect, it } from 'vitest'
import { groupTourSchema, type GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import type { Combo } from '@/lib/scheduled-combos/schema'
import { comboEntry, findProducts, showroomEntry, tourEntry } from '@/lib/sales-assistant/catalog'
import { checkMessage, isBlocked } from '@/lib/sales-assistant/message'
import { needSchema } from '@/lib/sales-assistant/model'
import { buildSuggestion } from '@/lib/sales-assistant/suggest'

/**
 * The 14 questions real customers asked (27/12/2026, no names or numbers kept),
 * as the AI read them, against the tours on sale that day. Guards the search:
 * which products may come up, and which must not.
 */
const today = '2026-12-27'
const weekly = { pattern: 'WEEKLY', weekdays: [1, 6], priceAdult: 2_000_000 }
const tour = (slug: string, name: string, route: string, durationDays: number, countries: string[], destinations: string[], departureCities: string[], dates: string[] = []) =>
  tourEntry(groupTourSchema.parse({ id: slug, market: 'INTERNATIONAL', slug, name, route, summary: 's', durationDays, durationNights: durationDays - 1, region: 'x', countries, destinations, departureCities, status: 'PUBLISHED', departures: dates.map((departureDate) => ({ departureDate, priceAdult: 9_000_000 })), ...(dates.length ? {} : { recurrence: weekly }) }) as GroupTour)
const hotel = (slug: string, name: string, area: string) => showroomEntry({ id: slug, kind: 'HOTEL', areaId: 'a', slug, name, summary: 's', facts: [], amenities: [], location: {}, status: 'PUBLISHED' } as never, { name: area } as never)
const combo = comboEntry({
  slug: 'ha-noi-phu-quoc', name: 'Hà Nội – Phú Quốc, bay thẳng', departureCity: 'Hà Nội', destination: 'Phú Quốc', summary: '', highlights: [], includes: [], bookingCutoffDays: 2,
  ageBands: [{ key: 'adult', label: 'người lớn', minAge: 12, maxAge: 99 }], priceClasses: [{ key: 'std', label: 'tiêu chuẩn' }],
  departures: [{ id: 'd1', departureDate: '2027-03-05', returnDate: '2027-03-07', availability: 'OPEN', isOpen: true, prices: { std: { adult: 2_890_000 } } }],
} as unknown as Combo)

const CN = ['Trung Quốc']
const entries = [
  tour('phu-quoc-4n3d', 'Phú Quốc 4N3Đ: Nam Đảo – Bắc Đảo', 'Sân bay Phú Quốc – Dinh Cậu – Nam Đảo', 4, ['Phú Quốc'], ['Dinh Cậu', 'Nam Đảo'], ['Phú Quốc']),
  tour('da-nang-3n2d', 'Combo Đà Nẵng – Hội An – Bà Nà Hills 3N2Đ', 'Đà Nẵng – Sơn Trà – Hội An – Bà Nà Hills', 3, ['Đà Nẵng', 'Hội An'], ['Phố cổ Hội An', 'Bà Nà Hills'], ['Đà Nẵng']),
  tour('cu-lao-cham', 'Cù Lao Chàm 1 ngày', 'Đà Nẵng / Hội An – Cù Lao Chàm', 1, ['Hội An'], ['Cù Lao Chàm'], ['Đà Nẵng']),
  tour('trang-an', 'Bái Đính – Tràng An 2N1Đ', 'Hải Phòng / Hà Nội – Bái Đính – Tràng An', 2, ['Ninh Bình'], ['Bái Đính', 'Tràng An'], ['Hải Phòng', 'Hà Nội']),
  tour('sapa', 'Hải Phòng – Sapa – bản Cát Cát 2N2Đ', 'Hải Phòng – Sapa – Cát Cát – Hải Phòng', 2, ['Sapa'], ['Sapa', 'Bản Cát Cát'], ['Hải Phòng']),
  tour('nam-ninh', 'Nam Ninh: Thái Bình cổ trấn', 'Hải Phòng – Nam Ninh', 4, CN, ['Nam Ninh', 'Thái Bình cổ trấn'], ['Hải Phòng'], ['2027-01-02', '2027-02-06']),
  tour('dong-hung', 'Đông Hưng – Trúc Sơn Cổ Trấn 2N1Đ', 'Hải Phòng – Móng Cái – Đông Hưng', 2, CN, ['Móng Cái', 'Đông Hưng'], ['Hải Phòng'], ['2027-01-01']),
  tour('cuu-trai-cau', 'Trùng Khánh 6N5Đ: Cửu Trại Câu', 'Hà Nội – Trùng Khánh – Cửu Trại Câu – Hà Nội', 6, CN, ['Trùng Khánh', 'Cửu Trại Câu'], ['Hà Nội'], ['2027-01-21', '2027-02-04']),
  tour('dai-ly', 'Đại Lý – Côn Minh 4N4Đ', 'Hải Phòng – Hà Nội – Hà Khẩu – Đại Lý – Côn Minh', 4, CN, ['Hà Khẩu', 'Đại Lý', 'Côn Minh'], ['Hải Phòng', 'Hà Nội'], ['2027-02-06']),
  tour('quang-chau-5n4d', 'Quảng Châu – Chu Hải – Thâm Quyến 5N4Đ', 'Hải Phòng – Quảng Châu – Chu Hải – Thâm Quyến', 5, CN, ['Quảng Châu', 'Chu Hải', 'Thâm Quyến'], ['Hải Phòng'], ['2027-01-05', '2027-02-09']),
  tour('malaysia-singapore', 'Malaysia – Singapore 5N4Đ', 'Hà Nội – Kuala Lumpur – Singapore – Hà Nội', 5, ['Malaysia', 'Singapore'], ['Kuala Lumpur', 'Singapore'], ['Hà Nội'], ['2027-01-21', '2027-02-06']),
  hotel('sapa-highland', 'Sapa Highland Resort', 'Sapa'),
  hotel('nesta-saigon', 'Nesta Hotel Saigon', 'TP. Hồ Chí Minh'),
  hotel('paracel', 'Paracel Beach Hotel', 'Đà Nẵng'),
  combo,
]
const search = (need: Record<string, unknown>) => {
  const parsed = needSchema.parse(need)
  const found = findProducts(entries, parsed, today)
  return { need: parsed, ...found, slugs: found.candidates.map((c) => c.ref.split(':')[1]).sort() }
}

describe('products at the place the customer asked for', () => {
  it.each<[string, Record<string, unknown>, string[]]>([
    ['C1 Phú Quốc, tháng 3', { destinations: ['Phú Quốc'], dateFrom: '2027-03-01', dateTo: '2027-03-31', days: 3 }, ['ha-noi-phu-quoc', 'phu-quoc-4n3d']],
    ['C10 Đà Nẵng 3N2Đ từ TP.HCM', { destinations: ['Đà Nẵng'], kinds: ['combo'], adults: 2, days: 3, departureCity: 'TP. Hồ Chí Minh' }, ['cu-lao-cham', 'da-nang-3n2d', 'paracel']],
    ['C11 Nam Ninh và Đông Hưng', { destinations: ['Nam Ninh', 'Đông Hưng'], kinds: ['group_tour'], adults: 1, departureCity: 'Hải Phòng' }, ['dong-hung', 'nam-ninh']],
    ['C12 Cửu Trại Câu', { destinations: ['Cửu Trại Câu'], kinds: ['group_tour'], departureCity: 'Hải Phòng' }, ['cuu-trai-cau']],
    ['C14 Trung Quốc dịp Tết', { destinations: ['Trung Quốc'], kinds: ['group_tour'], dateFrom: '2027-02-01', dateTo: '2027-02-11' }, ['cuu-trai-cau', 'dai-ly', 'dong-hung', 'nam-ninh', 'quang-chau-5n4d']],
  ])('%s', (_, need, expected) => {
    expect(search(need)).toMatchObject({ nothingFits: false, slugs: expected })
  })
})

describe('a place we do not sell: the same area or nothing', () => {
  it.each<[string, Record<string, unknown>, string[]]>([
    ['C2 khách sạn Tam Đảo, 90 khách', { destinations: ['Tam Đảo'], nearby: ['Sapa'], kinds: ['hotel'], adults: 90, privateGroup: true }, ['sapa-highland']],
    ['C4 Măng Đen', { destinations: ['Măng Đen'], days: 5 }, []],
    ['C5 khách sạn Tam Đảo, không có gì gần', { destinations: ['Tam Đảo'], kinds: ['hotel'], adults: 2 }, []],
    ['C7 Thái Lan dịp Tết', { destinations: ['Thái Lan'], nearby: ['Malaysia', 'Singapore'], kinds: ['group_tour', 'combo'], days: 4 }, ['malaysia-singapore']],
    ['C8 Hà Nội 1 ngày từ Hải Phòng', { destinations: ['Hà Nội'], days: 1, adults: 4, childAges: [2], departureCity: 'Hải Phòng' }, []],
    ['C9 vé và khách sạn Hà Nội', { destinations: ['Hà Nội'], kinds: ['combo'], days: 3, departureCity: 'TP. Hồ Chí Minh' }, []],
    ['C13 Shangri-La', { destinations: ['Shangri-La'], nearby: ['Đại Lý', 'Côn Minh'] }, ['dai-ly']],
  ])('%s', (_, need, expected) => {
    expect(search(need)).toMatchObject({ nothingFits: true, slugs: expected })
  })
})

describe('only a plane ticket', () => {
  it.each<[string, Record<string, unknown>]>([
    ['C3 Hải Phòng – TP.HCM', { destinations: ['Thành phố Hồ Chí Minh'], flightOnly: true, departureCity: 'Hải Phòng' }],
    ['C6 Chicago – Hà Nội', { destinations: ['Hà Nội'], flightOnly: true, departureCity: 'Chicago' }],
  ])('%s offers no tour and no hotel', (_, need) => {
    expect(search(need)).toMatchObject({ nothingFits: false, slugs: [] })
  })
})

describe('a message without products', () => {
  const closing = { note: 'n', signature: 's' }
  const said = (need: Record<string, unknown>, opening: string) => {
    const s = search(need)
    return buildSuggestion({ opening, picks: [], closing: 'c' }, s, s.need, closing, today)
  }
  it('always says that we do not sell the place', () => {
    expect(said({ destinations: ['Tam Đảo'] }, 'Dạ em chào anh.').opening).toBe('Dạ em chào anh. Hiện bên em chưa có sẵn sản phẩm ở Tam Đảo ạ.')
    expect(said({ destinations: ['Tam Đảo'] }, 'Dạ, bên em chưa có khách sạn ở Tam Đảo ạ.').opening).toBe('Dạ, bên em chưa có khách sạn ở Tam Đảo ạ.')
  })
  it('leaves everything unticked when the AI chose nothing', () => {
    const s = said({ destinations: ['Phú Quốc'] }, 'Dạ em chào cô.')
    expect(s.options.length).toBeGreaterThan(0)
    expect(s.options.some((o) => o.selected)).toBe(false)
  })
  it('answers a ticket request when the AI is down', () => {
    const s = said({ destinations: ['Hà Nội'], flightOnly: true }, '')
    expect(s.options).toEqual([])
    expect(s.opening).toContain('vé máy bay')
  })
  it('lets staff type the fare, but still not promise a seat', () => {
    const need = search({ flightOnly: true }).need
    const issues = checkMessage('Vé ngày 02/01 giá 1.890.000đ ạ', [], need)
    expect(issues.map((i) => i.level)).toEqual(['warn', 'warn'])
    expect(isBlocked(checkMessage('Vẫn còn chỗ ạ', [], need))).toBe(true)
  })
})
