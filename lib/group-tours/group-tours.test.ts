import { describe, expect, it } from 'vitest'
import { groupToursSeed } from '@/lib/group-tours/group-tours-seed'
import {
  applyFilters,
  buildFilterOptions,
  effectiveStatus,
  groupByMonth,
  homepageTourCards,
  priceFrom,
  recurrenceLabel,
  recurrenceRunsOn,
  recurringDates,
  returnDateOf,
  tourPriceFrom,
  seasonOf,
  todayInVietnam,
  toCardModel,
  upcomingDepartures,
  durationLabel,
} from '@/lib/group-tours/derive'
import { formatMillions } from '@/lib/group-tours/derive'
import {
  mergeDepartures,
  normalizeDate,
  normalizeMoney,
  parseDepartureCsv,
  parseImportJson,
  toImportFile,
} from '@/lib/group-tours/import-format'
import { formatPriceOptions, parseGallery, parseLegs, parsePriceOptions, formatLegs } from '@/lib/group-tours/form-codec'
import { slugify } from '@/lib/group-tours/slugify'
import { mapDepartureRow } from '@/modules/group-tours/infrastructure/group-tour.repository'
import type { GroupTourDeparture } from '@/modules/group-tours/schemas/group-tour.schema'

const TODAY = '2026-11-30'

describe('seed', () => {
  it('has 10 international and 27 domestic tours with unique ids and slugs', () => {
    expect(groupToursSeed).toHaveLength(37)
    expect(new Set(groupToursSeed.map((t) => t.id)).size).toBe(37)
    expect(new Set(groupToursSeed.map((t) => t.slug)).size).toBe(37)
    expect(groupToursSeed.filter((t) => t.market === 'INTERNATIONAL')).toHaveLength(10)
    expect(groupToursSeed.filter((t) => t.market === 'DOMESTIC')).toHaveLength(27)
  })

  it('never shows staff-only words in public text', () => {
    for (const tour of groupToursSeed) {
      const publicPart: Partial<typeof tour> = { ...tour }
      delete publicPart.internalNote
      delete publicPart.sourceRef
      expect(JSON.stringify(publicPart)).not.toMatch(/giá net|hoa hồng|commission|đại lý cấp|Trang An Travel|giá đối tác|Vina Phu Quoc|GROUP BUS|Yoda|Danang Group Tour/i)
    }
  })

  it('a tour without a price shows no price (no invented numbers)', () => {
    const usa = groupToursSeed.find((t) => t.slug.startsWith('my-dong-tay'))!
    expect(priceFrom(upcomingDepartures(usa.departures, TODAY))).toBeUndefined()
  })

  it('keeps every future date, even many months ahead', () => {
    const nanning = groupToursSeed.find((t) => t.slug.startsWith('nam-ninh'))!
    const months = groupByMonth(upcomingDepartures(nanning.departures, TODAY))
    expect(months.length).toBeGreaterThanOrEqual(4)
  })
})

describe('derive', () => {
  const d = (date: string, extra: Partial<GroupTourDeparture> = {}): GroupTourDeparture => ({ departureDate: date, status: 'OPEN', ...extra })

  it('hides past and cancelled dates', () => {
    const list = [d('2026-11-01'), d('2026-12-01'), d('2026-12-05', { status: 'CANCELLED' }), d('2027-06-01')]
    expect(upcomingDepartures(list, TODAY).map((x) => x.departureDate)).toEqual(['2026-12-01', '2027-06-01'])
  })

  it('price from skips full dates when others are priced', () => {
    expect(priceFrom([d('2026-12-01', { priceAdult: 10, status: 'FULL' }), d('2026-12-02', { priceAdult: 20 })])).toBe(20)
  })

  it('computes return date from duration', () => {
    expect(returnDateOf({ departureDate: '2026-12-30' }, 5)).toBe('2027-01-03')
  })

  it('low seats become LIMITED', () => {
    expect(effectiveStatus(d('2026-12-01', { seatsAvailable: 3 }))).toBe('LIMITED')
    expect(effectiveStatus(d('2026-12-01', { seatsAvailable: 0 }))).toBe('FULL')
  })

  it('seasons', () => {
    expect(seasonOf('2027-01-10')).toBe('dong')
    expect(seasonOf('2027-03-10')).toBe('xuan')
  })

  it('today is in Vietnam time', () => {
    expect(todayInVietnam(new Date('2026-11-30T18:00:00Z'))).toBe('2026-12-01')
  })

  it('filters by country, month, price and search without diacritics', () => {
    const cards = groupToursSeed.filter((t) => t.status === 'PUBLISHED').map((t) => toCardModel(t, TODAY))
    expect(applyFilters(cards, { country: 'Nhật Bản' }).every((c) => c.countries.includes('Nhật Bản'))).toBe(true)
    expect(applyFilters(cards, { q: 'dai loan' }).length).toBeGreaterThan(0)
    expect(applyFilters(cards, { month: '2027-03' }).every((c) => c.months.includes('2027-03'))).toBe(true)
    expect(applyFilters(cards, { price: 'duoi-10' }).every((c) => (c.priceFrom ?? 0) < 10_000_000)).toBe(true)
    const options = buildFilterOptions(cards)
    expect(options.months.length).toBeGreaterThan(3)
    expect(options.transports.map((o) => o.value)).toContain('FLIGHT')
  })
})

describe('import format', () => {
  it('normalizes Vietnamese dates and money', () => {
    expect(normalizeDate('18/3/2027')).toBe('2027-03-18')
    expect(normalizeMoney('14.990.000đ')).toBe(14990000)
  })

  it('accepts a bare array and lifts percentages into notes', () => {
    const result = parseImportJson(
      JSON.stringify([
        {
          market: 'DOMESTIC',
          name: 'Hạ Long 2N1Đ',
          summary: 'Tour thử',
          durationDays: 2,
          durationNights: 1,
          region: 'Miền Bắc',
          departures: [{ departureDate: '05/12/2026', priceAdult: '2.500.000', priceChild: '75%' }],
        },
      ]),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const dep = result.file.tours[0].departures[0]
    expect(dep).toMatchObject({ departureDate: '2026-12-05', priceAdult: 2500000, priceChildNote: '75% giá người lớn' })
  })

  it('reports readable issues for bad JSON', () => {
    const result = parseImportJson('{"format":"minhviet.group-tours.v1","tours":[{"name":"x"}]}')
    expect(result.ok).toBe(false)
  })

  it('round-trips the seed through export and import', () => {
    const result = parseImportJson(JSON.stringify(toImportFile(groupToursSeed)))
    expect(result.ok).toBe(true)
  })

  it('parses a CSV of dates with semicolons and quotes', () => {
    const result = parseDepartureCsv('tour;departure_date;price_adult;note\n"dai-loan";20/01/2027;"14.990.000";Tết\n')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.rows[0]).toMatchObject({ tour: 'dai-loan', departure: { departureDate: '2027-01-20', priceAdult: 14990000, note: 'Tết' } })
  })

  it('merge updates by date and never deletes', () => {
    const merged = mergeDepartures(
      [{ id: 'a', departureDate: '2027-01-01', status: 'OPEN', priceAdult: 1 }, { id: 'b', departureDate: '2027-02-01', status: 'OPEN' }],
      [{ departureDate: '2027-01-01', status: 'LIMITED', priceAdult: 2 }, { departureDate: '2027-03-01', status: 'OPEN' }],
    )
    expect(merged.map((m) => [m.departureDate, m.id, m.priceAdult])).toEqual([
      ['2027-01-01', 'a', 2],
      ['2027-02-01', 'b', undefined],
      ['2027-03-01', undefined, undefined],
    ])
  })
})

describe('helpers', () => {
  it('slugify handles Vietnamese', () => {
    expect(slugify('Hàn Quốc – Trượt tuyết 5N4Đ')).toBe('han-quoc-truot-tuyet-5n4d')
  })

  it('form codec round-trips legs and gallery', () => {
    const legs = parseLegs('VN348 | Hà Nội | Nagoya | 00:15 | 06:30 | Bay đêm')
    expect(parseLegs(formatLegs(legs))).toEqual(legs)
    expect(parseGallery('/a.webp | Ảnh A')[0]).toEqual({ src: '/a.webp', alt: 'Ảnh A' })
  })

  it('maps a numeric-string database row', () => {
    expect(mapDepartureRow({ id: '00000000-0000-4000-8000-000000000001', departure_date: '2027-01-01', price_adult: '14990000', status: 'OPEN' })).toMatchObject({
      priceAdult: 14990000,
    })
  })
})

describe('repeating departures', () => {
  const seed = (prefix: string) => groupToursSeed.find((t) => t.slug.startsWith(prefix))!

  it('daily tours show every day ahead and count as having dates', () => {
    const sapa = seed('sapa-moana')
    expect(recurringDates(sapa.recurrence!, TODAY, 6)).toHaveLength(7)
    const card = toCardModel(sapa, TODAY)
    expect(card.recurrence?.label).toBe('Khởi hành hàng ngày')
    expect(card.priceFrom).toBe(4_350_000)
    expect(card.months.length).toBeGreaterThanOrEqual(6)
  })

  it('weekly Friday tours only run on Fridays and keep the Tết date', () => {
    const hg = seed('hai-phong-ha-giang')
    expect(recurrenceLabel(hg.recurrence!)).toBe('Thứ 6 hàng tuần')
    expect(recurringDates(hg.recurrence!, TODAY, 14)).toEqual(['2026-12-04', '2026-12-11'])
    expect(recurrenceRunsOn(hg.recurrence!, '2026-12-05')).toBe(false)
    expect(toCardModel(hg, TODAY).departures.map((d) => d.date)).toEqual(['2027-01-01'])
    expect(toCardModel(hg, TODAY).priceFrom).toBe(3_150_000)
  })

  it('Đà Nẵng tours publish the table price plus the agreed markup', () => {
    expect(toCardModel(seed('da-nang-ba-na-hills'), TODAY).priceFrom).toBe(1_200_000) // cheapest option: 1.050.000 + 150.000
    expect(seed('da-nang-ba-na-hills').recurrence?.priceAdult).toBe(1_400_000) // buffet: 1.250.000 + 150.000
    expect(seed('da-nang-city-tour').recurrence?.priceChild).toBe(400_000) // 250.000 + 150.000
    expect(seed('combo-da-nang-hoi-an-ba-na-3n2d').priceOptions.map((o) => o.priceAdult)).toEqual([2_140_000, 2_740_000, 3_040_000]) // +350.000
    expect(seed('combo-da-nang-hoi-an-ba-na-rung-dua').priceOptions.map((o) => o.priceAdult)).toEqual([2_740_000, 3_640_000, 4_090_000]) // +450.000
    expect(seed('combo-da-nang-hoi-an-ba-na-hue-phong-nha').priceOptions.map((o) => o.priceAdult)).toEqual([5_140_000, 6_340_000, 6_940_000]) // +550.000
    expect(toCardModel(seed('da-nang-hue-phong-nha-2n1d'), TODAY).priceFrom).toBeUndefined()
    expect(durationLabel(1, 0)).toBe('1 ngày')
    // Tours without a programme image of their own stay hidden until one arrives
    expect(groupToursSeed.filter((t) => t.slug.includes('da-nang') || t.slug.includes('hoi-an') || t.slug.includes('cu-lao')).filter((t) => t.status === 'DRAFT')).toHaveLength(8)
    expect(durationLabel(3, 2)).toBe('3N2Đ')
  })

  it('respects a season window', () => {
    const rec = { pattern: 'DAILY' as const, weekdays: [], startDate: '2026-12-10', endDate: '2026-12-12' }
    expect(recurringDates(rec, TODAY)).toEqual(['2026-12-10', '2026-12-11', '2026-12-12'])
  })

  it('overnight-bus tours come back nights days later', () => {
    expect(returnDateOf({ departureDate: '2026-12-01' }, 3, 3)).toBe('2026-12-04')
    expect(returnDateOf({ departureDate: '2026-12-01' }, 5, 4)).toBe('2026-12-05')
  })

  it('Phú Quốc price starts at the cheapest hotel class (retail price list)', () => {
    const pq = seed('phu-quoc-land-tour-ghep-3n2d')
    expect(tourPriceFrom([], pq.recurrence, pq.priceOptions)).toBe(1_350_000)
    expect(pq.priceOptions.find((o) => o.label === 'Khách sạn 5 sao')?.priceAdult).toBe(3_290_000)
  })

  it('price options round-trip through the admin text box', () => {
    const options = parsePriceOptions('Khách sạn 3 sao phố | 1.950.000 | Happy, Maison\nKhác | | Giá thực tế')
    expect(options).toEqual([
      { label: 'Khách sạn 3 sao phố', priceAdult: 1950000, note: 'Happy, Maison' },
      { label: 'Khác', note: 'Giá thực tế' },
    ])
    expect(parsePriceOptions(formatPriceOptions(options))).toEqual(options)
  })
})

describe('homepageTourCards', () => {
  it('lists real tour pages, featured first, and drops tours with no date left', () => {
    const tours = groupToursSeed.filter((t) => t.market === 'INTERNATIONAL')
    const cards = homepageTourCards(tours, '2026-12-22')
    expect(cards.length).toBeGreaterThan(0)
    expect(cards.length).toBeLessThanOrEqual(8)
    for (const card of cards) expect(card.href).toMatch(/^\/tour-ghep-quoc-te\/[a-z0-9-]+$/)
    const later = homepageTourCards(tours.map((t) => ({ ...t, isFeatured: false })), '2040-01-01')
    expect(later.every((c) => c.recurrence)).toBe(true)
  })
})

describe('formatMillions', () => {
  it('writes prices under one million in full', () => {
    expect(formatMillions(620_000)).toBe('620.000đ')
    expect(formatMillions(14_990_000)).toBe('14,99 triệu')
  })
})
