import { describe, expect, it, vi } from 'vitest'
import {
  cardFactsLine,
  emptyHotelSpec,
  findMoneyText,
  hotelFilterData,
  hotelFilterGroups,
  hotelSpecSchema,
  parseHotelSpec,
  propertyLabel,
  specTiles,
  suggestSuitableFor,
  visibleStars,
} from '@/lib/showroom/hotel-spec'
import { emptyMeetingRow, emptyRoomRow, formToSpecInput, specToForm } from '@/lib/showroom/hotel-spec-codec'
import { hotelSpecContentSchema, hotelSpecContentSeed, HOTEL_SPEC_CMS_KEY } from '@/lib/showroom/hotel-spec-content'
import { CMS_PAGES } from '@/lib/cms/page-registry'
import { mapItemRow } from '@/modules/showroom/infrastructure/showroom.repository'
import { nextHotelCode } from '@/modules/showroom/application/showroom.service'

const spec = hotelSpecSchema.parse({
  totalRooms: 384,
  beachAccess: 'PRIVATE',
  breakfast: 'BUFFET',
  pools: [{ kind: 'OUTDOOR', sizeM2: 1200 }, { kind: 'INDOOR' }],
  distances: [
    { place: 'Bến cano Bãi Cháy', distance: '5 phút cano' },
    { place: 'Sân bay Vân Đồn', distance: '~60 km · 1 giờ' },
  ],
  meetingRooms: [{ name: 'Grand Ballroom', areaM2: 1100, theater: 1200, banquet: 1000 }],
  amenityKeys: ['KIDS_CLUB', 'ELEVATOR', 'AIRPORT_TRANSFER'],
  policies: { checkIn: '14:00', checkOut: '12:00' },
  rooms: [{ name: 'Deluxe Ocean View', sizeMin: 38, view: 'SEA', bathtub: true }],
  suitableFor: ['FAMILY', 'MICE'],
})
const labels = hotelSpecContentSeed.tiles

describe('hotel spec: stars and labels', () => {
  it('shows stars only with a source (OFFICIAL or SUPPLIER)', () => {
    expect(visibleStars({ starRating: 5, starBasis: 'SUPPLIER' })).toBe(5)
    expect(visibleStars({ starRating: 5, starBasis: 'OFFICIAL' })).toBe(5)
    expect(visibleStars({ starRating: 5, starBasis: 'UNVERIFIED' })).toBeNull()
    expect(visibleStars({ starRating: 5, starBasis: null })).toBeNull()
    expect(propertyLabel({ propertyType: 'RESORT', starRating: 5, starBasis: 'SUPPLIER' })).toBe('Resort 5 sao')
    expect(propertyLabel({ propertyType: 'RESORT', starRating: 5, starBasis: 'UNVERIFIED' })).toBe('Resort')
    expect(propertyLabel({ propertyType: null })).toBeNull()
  })
})

describe('hotel spec: 8 quick tiles', () => {
  it('builds tiles in order and skips the ones without data', () => {
    const tiles = specTiles({ propertyType: 'RESORT', starRating: 5, starBasis: 'SUPPLIER' }, spec, labels)
    expect(tiles.map((t) => t.key)).toEqual(['type', 'rooms', 'checkInOut', 'beach', 'pool', 'breakfast', 'airport', 'meeting'])
    expect(tiles.find((t) => t.key === 'checkInOut')?.value).toBe('14:00 / 12:00')
    expect(tiles.find((t) => t.key === 'pool')?.value).toBe('Ngoài trời + Trong nhà')
    expect(tiles.find((t) => t.key === 'meeting')?.value).toBe('Đến 1.200 khách')
    expect(specTiles({}, emptyHotelSpec(), labels)).toEqual([])
  })

  it('homestays swap airport/meeting for host and experiences', () => {
    const homestay = hotelSpecSchema.parse({ hostOnSite: true, experiences: 'Nấu cơm lam cùng chủ nhà. Đi bộ bản.' })
    const keys = specTiles({ propertyType: 'HOMESTAY' }, homestay, labels).map((t) => t.key)
    expect(keys).toEqual(['type', 'host', 'experiences'])
  })
})

describe('hotel spec: money check (no price on the web)', () => {
  it.each([
    'Phụ thu 350.000đ/đêm',
    'Giường phụ 500k/đêm',
    'Trẻ em 6-11 tuổi: 250,000 VND',
    'Ăn sáng 15 USD',
    '$20 per child',
    'Phụ thu 1,2 triệu',
  ])('rejects "%s"', (text) => {
    expect(findMoneyText({ policies: { extraBed: text, childBands: [] } })?.path).toBe('policies.extraBed')
  })

  it.each(['Ở tối thiểu 2 đêm dịp lễ', '0-5 tuổi miễn phí', 'Cách biển 200 m', 'Sân bay ~60 km · 1 giờ', 'Hội trường 1.200 khách', '3 đến 5 tuổi'])(
    'accepts "%s"',
    (text) => {
      expect(findMoneyText({ note: text })).toBeNull()
    },
  )

  it('finds money deep inside rows', () => {
    const found = findMoneyText({ rooms: [{ name: 'Deluxe', note: 'Giá 2.000.000 đồng' }] })
    expect(found?.path).toBe('rooms[1].note')
  })
})

describe('hotel spec: suggestions and filters', () => {
  it('suggests "phù hợp cho" from the data', () => {
    expect(suggestSuitableFor({ propertyType: 'RESORT' }, spec)).toEqual(['FAMILY', 'COUPLE', 'MICE', 'SENIOR'])
    expect(suggestSuitableFor({ propertyType: 'HOMESTAY' }, emptyHotelSpec())).toEqual(['FRIENDS'])
  })

  it('card data attributes and filter groups only list what exists', () => {
    const items = [
      { propertyType: 'RESORT' as const, starRating: 5, starBasis: 'SUPPLIER' as const, spec },
      { propertyType: 'RESORT' as const, starRating: 5, starBasis: 'UNVERIFIED' as const, spec: emptyHotelSpec() },
      { propertyType: 'HOMESTAY' as const, spec: hotelSpecSchema.parse({ suitableFor: ['FRIENDS'] }) },
    ]
    expect(hotelFilterData(items[0])).toMatchObject({ 'data-type': 'RESORT', 'data-stars': '5', 'data-suit': 'FAMILY MICE' })
    expect(hotelFilterData(items[0])['data-facets']).toBe('beach pool meeting200 kidsClub airportTransfer')
    expect(hotelFilterData(items[1])['data-stars']).toBe('unverified')
    const groups = hotelFilterGroups(items, { beach: 'b', pool: 'p', meeting200: 'm', kidsClub: 'k', airportTransfer: 'a' })
    expect(groups.types).toEqual([
      { value: 'RESORT', label: 'Resort', count: 2 },
      { value: 'HOMESTAY', label: 'Homestay', count: 1 },
    ])
    // Star options add up to the total: 1 shown 5-star + 2 without a shown rating.
    expect(groups.stars).toEqual([
      { value: '5', label: '5 sao', count: 1 },
      { value: 'unverified', label: 'Chưa xác minh hạng sao', count: 2 },
    ])
    expect(hotelFilterGroups(items, { beach: 'b', pool: 'p', meeting200: 'm', kidsClub: 'k', airportTransfer: 'a' }, 'Chưa có hạng sao').stars[1].label).toBe('Chưa có hạng sao')
    expect(groups.suitable.map((o) => o.value)).toEqual(['FAMILY', 'MICE', 'FRIENDS'])
    expect(cardFactsLine(spec)).toBe('384 phòng · Có bãi biển riêng')
  })
})

describe('hotel spec: admin form codec', () => {
  it('round-trips a full spec through the form', () => {
    const full = hotelSpecSchema.parse({
      ...spec,
      highlights: [{ title: 'Cả hòn đảo cho kỳ nghỉ', text: 'Ra đảo bằng cano.' }],
      outlets: [{ name: 'Akoya', cuisine: 'Nhật Bản' }],
      roomIncludes: ['Ăn sáng cho số khách tối đa'],
      rooms: [{ name: 'Family Suite', sizeMin: 72, sizeMax: 80, occupancy: ['2 người lớn + 2 trẻ em', '3 người lớn'], maxChildAge: 11, extraBed: true, count: 20 }],
      policies: { checkIn: '14:00', checkOut: '12:00', childAgeBasis: 'BIRTH_YEAR', childBands: [{ fromAge: 0, toAge: 5, rule: 'Miễn phí ngủ chung' }, { fromAge: 12, rule: 'Như người lớn' }] },
    })
    const back = hotelSpecSchema.parse(formToSpecInput(specToForm(full)))
    expect(back).toEqual(full)
  })

  it('drops empty rows and reads "1.200" as 1200', () => {
    const form = specToForm(emptyHotelSpec())
    const meeting = { ...emptyMeetingRow(), name: 'Sảnh A', theater: '1.200', areaM2: '220' }
    const parsed = hotelSpecSchema.parse(formToSpecInput({ ...form, rooms: [emptyRoomRow()], meetingRooms: [meeting, emptyMeetingRow()] }))
    expect(parsed.rooms).toEqual([])
    expect(parsed.meetingRooms).toEqual([{ name: 'Sảnh A', areaM2: 220, theater: 1200 }])
  })

  it('rejects a bad check-in time', () => {
    expect(hotelSpecSchema.safeParse({ policies: { checkIn: '2pm' } }).success).toBe(false)
  })
})

describe('hotel spec: rows and codes', () => {
  it('an invalid spec in a row never hides the hotel', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(parseHotelSpec({ totalRooms: 'many' })).toEqual(emptyHotelSpec())
    const item = mapItemRow({
      id: 'x',
      kind: 'HOTEL',
      area_id: 'a',
      slug: 'khach-san-a',
      name: 'A',
      summary: 'S',
      status: 'PUBLISHED',
      property_type: 'RESORT',
      star_rating: 5,
      star_basis: 'SUPPLIER',
      spec: { totalRooms: 'many' },
    })
    expect(item?.propertyType).toBe('RESORT')
    expect(item?.spec.totalRooms).toBeUndefined()
  })

  it('rows from before SQL 0054 (no new columns) still parse', () => {
    const item = mapItemRow({ id: 'x', kind: 'CRUISE', area_id: 'a', slug: 'tau-a', name: 'A', summary: 'S', status: 'DRAFT' })
    expect(item?.spec).toEqual(emptyHotelSpec())
    expect(item?.propertyType).toBeUndefined()
  })

  it('next hotel code KS_<KÝ HIỆU>_NNN', () => {
    expect(nextHotelCode('VPHL', [])).toBe('KS_VPHL_001')
    expect(nextHotelCode('VPHL', ['KS_VPHL_001', 'KS_VPHL_007', 'KS_ABC_009'])).toBe('KS_VPHL_008')
  })
})

describe('hotel spec CMS text', () => {
  it('is registered for Admin → Nội dung trang and the seed is valid', () => {
    expect(CMS_PAGES[HOTEL_SPEC_CMS_KEY].path).toBe('/hotels')
    expect(hotelSpecContentSchema.safeParse(hotelSpecContentSeed).success).toBe(true)
    expect(findMoneyText(hotelSpecContentSeed)).toBeNull()
  })
})
