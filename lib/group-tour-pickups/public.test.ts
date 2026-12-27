import { describe, expect, it } from 'vitest'
import { groupToursSeed } from '@/lib/group-tours/group-tours-seed'
import { GROUP_TOUR_PICKUP_LABELS as T, groupTourPageSeeds } from '@/lib/group-tours/cms-content'
import { applyFilters, buildFilterOptions, pickupFromLegacy, toCardModel, tourPriceFrom } from '@/lib/group-tours/derive'
import { buildProgramModel } from '@/lib/group-tours/program/model'
import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import type { TourPickup } from '@/lib/group-tour-pickups/schema'
import {
  cardPickupAreas,
  groupByRoute,
  needsContact,
  pickupLeadLabel,
  pickupPlaceLine,
  pickupPriceLine,
  pickupTimeLine,
  priceAtPickup,
  toPublicPickups,
  withPickups,
  type PublicPickup,
} from '@/lib/group-tour-pickups/public'

const TODAY = '2026-12-27'
const area = (name: string, slug: string, position: number) => ({ name, slug, position })
const HP = area('Hải Phòng', 'hai-phong', 10)
const HN = area('Hà Nội', 'ha-noi', 20)
const HD = area('Hải Dương', 'hai-duong', 30)
const LC = area('Lào Cai', 'lao-cai', 70)
let n = 0
const point = (p: Partial<PublicPickup>) =>
  ({ id: `p${++n}`, area: HP, kind: 'FIXED', timeMode: 'CONTACT', dayOffset: 0, adjustType: 'NONE', adjustUnit: 'PER_GUEST', ...p }) as PublicPickup
const conMinh = [
  point({ area: HP, place: { name: 'Viện Y học biển', address: 'Đối diện AEON MALL' }, timeMode: 'EXACT', time: '22:00', dayOffset: -1 }),
  point({ area: HD, kind: 'ROUTE', adjustType: 'CONTACT' }),
  point({ area: LC, kind: 'BORDER', place: { name: 'Cửa khẩu quốc tế Lào Cai' }, adjustType: 'DISCOUNT', amountAdult: 400_000 }),
]
const base = groupToursSeed.find((t) => t.market === 'INTERNATIONAL' && t.departures.length)!
const tour = (patch: Partial<GroupTour> = {}): GroupTour => ({ ...base, ...patch })

describe('chữ của điểm đón', () => {
  it('says "Liên hệ Minh Việt Travel" for whatever is not known yet', () => {
    const p = point({ adjustType: 'CONTACT' })
    expect(pickupPlaceLine(p, T)).toBe('Chỗ đón: Liên hệ Minh Việt Travel')
    expect(pickupTimeLine(p, T)).toBe('Liên hệ Minh Việt Travel')
    expect(pickupPriceLine(p, T, true)).toBe('Liên hệ Minh Việt Travel')
    expect(needsContact(p)).toBe(true)
    expect(needsContact(conMinh[0])).toBe(false)
  })
  it('writes the clock, the night before, an expected time and flight or train hours', () => {
    expect(pickupTimeLine(conMinh[0], T)).toBe('22:00 đêm trước')
    expect(pickupTimeLine(point({ timeMode: 'APPROX', time: '05:00', timeTo: '06:30' }), T)).toBe('Dự kiến 05:00 – 06:30')
    expect(pickupTimeLine(point({ kind: 'AIRPORT', timeMode: 'TICKET' }), T)).toBe('Theo giờ bay')
    expect(pickupTimeLine(point({ kind: 'STATION', timeMode: 'TICKET' }), T)).toBe('Theo giờ tàu, xe')
  })
  it('tells staff the point, the time and the price in one line', () => {
    expect(pickupLeadLabel(conMinh[2], T, true)).toBe(
      'Lào Cai, Cửa khẩu quốc tế Lào Cai, Giờ đón: Liên hệ Minh Việt Travel, Giá tại điểm đón: Giảm 400.000đ/khách',
    )
    expect(pickupLeadLabel(conMinh[1], T, true)).toContain('Hải Dương, Đón dọc tuyến')
  })
  it('keeps two separate buses apart', () => {
    const buses = [point({ routeLabel: 'Xe từ Hải Phòng' }), point({ area: HN, routeLabel: 'Xe từ Hà Nội' })]
    expect(groupByRoute(buses).map((g) => g.label)).toEqual(['Xe từ Hải Phòng', 'Xe từ Hà Nội'])
    expect(groupByRoute(conMinh)).toHaveLength(1)
  })
})

describe('giá theo điểm đón', () => {
  const prices = { adult: 7_290_000, child: 6_690_000, infant: 2_190_000 }
  it('takes the discount off adult and child, never off an infant unless entered', () => {
    const r = priceAtPickup(prices, conMinh[2])
    expect([r.adult.total, r.child.total, r.infant.total]).toEqual([6_890_000, 6_290_000, 2_190_000])
    expect(r.infant.delta).toBe(0)
    expect(priceAtPickup(prices, { ...conMinh[2], amountChild: 0, amountInfant: 100_000 })).toMatchObject({
      child: { total: 6_690_000 },
      infant: { total: 2_090_000 },
    })
  })
  it('adds a surcharge, and leaves guest prices alone when it is per group', () => {
    const plus = point({ adjustType: 'SURCHARGE', amountAdult: 200_000 })
    expect(priceAtPickup(prices, plus).adult.total).toBe(7_490_000)
    const group = priceAtPickup(prices, { ...plus, adjustUnit: 'PER_GROUP' })
    expect(group.adult.total).toBe(7_290_000)
    expect(group.groupDelta).toBe(200_000)
  })
  it('never invents a price: unpriced stays empty, unknown difference stays at the standard price', () => {
    expect(priceAtPickup({}, conMinh[2]).adult.total).toBeUndefined()
    expect(priceAtPickup(prices, conMinh[1]).adult.total).toBe(7_290_000)
  })
})

describe('gộp với tour', () => {
  it('drops points of a hidden area and the name of a hidden place', () => {
    const p = { id: 'x', tourId: 't', areaId: 'a', placeId: 'b', kind: 'FIXED', timeMode: 'CONTACT', dayOffset: 0, adjustType: 'NONE', adjustUnit: 'PER_GUEST' } as TourPickup
    const a = { id: 'a', ...HP, isActive: true }
    const b = { id: 'b', areaId: 'a', kind: 'FIXED', name: 'Bến', isDefault: false, isActive: true } as const
    expect(toPublicPickups([p], [a], [b])[0].place?.name).toBe('Bến')
    expect(toPublicPickups([p], [a], [{ ...b, isActive: false }])[0].place).toBeUndefined()
    expect(toPublicPickups([p], [{ ...a, isActive: false }], [b])).toEqual([])
  })
  it('removes a price line that only repeats a pickup point (Đông Hưng)', () => {
    const t = withPickups(tour({ priceOptions: [{ label: 'Khách đón tại cửa khẩu Móng Cái', note: 'Giảm 300.000' }, { label: 'Khách sạn 4 sao', priceAdult: 5_000_000 }] }), conMinh)
    expect(t.priceOptions.map((o) => o.label)).toEqual(['Khách sạn 4 sao'])
  })
  it('turns "đón tại / tự đến" prices into the standard price, so "Giá từ" is not the discounted one (Cù Lao Chàm)', () => {
    const cham = tour({
      departures: [],
      recurrence: { pattern: 'DAILY', weekdays: [] },
      priceOptions: [
        { label: 'Đón tại Đà Nẵng hoặc Hội An (08:00 – 15:00)', priceAdult: 670_000, note: 'Trẻ em 5 – 9 tuổi: 566.000đ' },
        { label: 'Tự đến cảng (09:00 – 15:00)', priceAdult: 600_000, note: 'Trẻ em 5 – 9 tuổi: 510.000đ' },
      ],
    })
    const t = withPickups(cham, [point({}), point({ adjustType: 'DISCOUNT', amountAdult: 70_000 })])
    expect(t.priceOptions).toEqual([])
    expect(t.recurrence).toMatchObject({ priceAdult: 670_000, priceChildNote: '5 – 9 tuổi: 566.000đ' })
    expect(tourPriceFrom([], t.recurrence, t.priceOptions)).toBe(670_000)
    // No discount entered: the list is the only place with the price, keep it.
    expect(withPickups(cham, [point({})]).priceOptions).toHaveLength(2)
  })
})

describe('thẻ tour và bộ lọc', () => {
  const cards = [
    toCardModel(withPickups(tour({ id: 'a', departureCities: ['Hải Phòng', 'Hà Nội'] }), conMinh), TODAY),
    toCardModel(tour({ id: 'b', departureCities: ['Hà Nội'] }), TODAY),
  ]
  it('marks Hải Dương as not agreed yet, a known place without a time as fine', () => {
    expect(cardPickupAreas({ pickups: conMinh, departureCities: [] }).map((a) => [a.slug, a.clear])).toEqual([
      ['hai-phong', true],
      ['hai-duong', false],
      ['lao-cai', true],
    ])
  })
  it('filters by area and by kind, and counts both', () => {
    expect(applyFilters(cards, { pickup: 'hai-duong' }).map((t) => t.id)).toEqual(['a'])
    expect(applyFilters(cards, { pickupKind: 'BORDER' }).map((t) => t.id)).toEqual(['a'])
    expect(applyFilters(cards, { q: 'đón hải dương' }).map((t) => t.id)).toEqual(['a'])
    const options = buildFilterOptions(cards)
    expect(options.pickups.map((o) => o.label)).toEqual(['Hải Phòng', 'Hải Dương', 'Lào Cai', 'Hà Nội'])
    expect(options.pickupKinds.map((o) => o.label)).toEqual(['Cửa khẩu', 'Điểm đón cố định', 'Dọc tuyến'])
  })
  it('a tour without points stays in the filter through its departure city', () => {
    expect(applyFilters(cards, { pickup: 'ha-noi' }).map((t) => t.id)).toEqual(['b'])
    expect(cardPickupAreas({ departureCities: ['TP. Hồ Chí Minh'] })[0].slug).toBe('ho-chi-minh')
  })
  it('old "?from=" links open the same place', () => {
    expect(pickupFromLegacy({ from: 'Hà Nội', month: '2027-01' }, cards)).toEqual({ pickup: 'ha-noi', month: '2027-01' })
    expect(pickupFromLegacy({ from: 'Cần Thơ' }, cards)).toEqual({ from: 'Cần Thơ' })
    expect(pickupFromLegacy({ q: 'x' }, cards)).toEqual({ q: 'x' })
  })
})

it('the PDF lists the same points, times and prices', () => {
  const content = groupTourPageSeeds['tour-ghep-quoc-te']
  const site = { legalName: 'MV', address: '', hotline: '', email: '', website: '' }
  const m = buildProgramModel(withPickups(tour(), conMinh), { today: TODAY, site, texts: content.program, giftTexts: content.gifts, pickupTexts: content.pickup })
  expect(m.facts.find((f) => f.label === 'Đón tại')?.value).toBe('Hải Phòng, Hải Dương, Lào Cai')
  expect(m.pickups.map((p) => p.price)).toEqual(['Giá chuẩn', 'Liên hệ Minh Việt Travel', 'Giảm 400.000đ/khách'])
})
