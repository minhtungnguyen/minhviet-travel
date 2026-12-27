import { describe, expect, it } from 'vitest'
import { filterTourList, parseTourListFilters, placeCounts, sortTourList, toTourListItem, tourListBackHref, tourListQuery, tourListStats, TOUR_GAPS, type TourListRow } from '@/lib/group-tours/admin-list'
import { countPendingSuggestions, pendingSuggestions } from '@/lib/group-tours/compare'
import { groupToursSeed } from '@/lib/group-tours/group-tours-seed'

const today = '2026-12-27'
const row = (id: string, change: Partial<TourListRow> = {}): TourListRow => ({
  id, market: 'INTERNATIONAL', status: 'PUBLISHED', slug: id, name: `Tour ${id}`, durationDays: 4, durationNights: 3, region: 'Đông Bắc Á', countries: ['Trung Quốc'],
  destinations: [], departureCities: ['Hải Phòng'], priceOptions: [], departures: [{ departureDate: '2027-01-10', priceAdult: 9_000_000, status: 'OPEN' }],
  supplierId: '11111111-1111-4111-8111-111111111111', isFeatured: false, position: 0, updatedAt: '2026-12-01', photos: 6, pickupAreas: ['Hải Phòng'], pickupTotal: 1, pickupIncomplete: 0, ...change,
})
const list = (...rows: TourListRow[]) => rows.map((r) => toTourListItem(r, today))
const f = (params: Record<string, string> = {}) => parseTourListFilters(params)
const ids = (items: { id: string }[]) => items.map((t) => t.id)

const items = list(
  row('a', { internalCode: 'MV_THS_TQ_001', name: 'Quý Châu: Nam Ninh – Lệ Ba' }),
  row('b', { countries: ['Hồng Kông', 'Trung Quốc'], departures: [{ departureDate: '2027-03-01', status: 'OPEN' }], photos: 3, supplierId: undefined }),
  row('c', { countries: ['Hồng Kông'], departures: [], pickupTotal: 0, position: 5, status: 'ARCHIVED' }),
  row('d', { market: 'DOMESTIC', countries: ['Việt Nam', 'Sapa'], departures: [], recurrence: { pattern: 'WEEKLY', weekdays: [6], priceAdult: 3_000_000 } as never }),
)

describe('danh sách tour ghép trong Admin', () => {
  it('says what each tour still needs', () => {
    expect(Object.fromEntries(items.map((t) => [t.id, t.gaps]))).toEqual({ a: [], b: ['gia', 'anh', 'ncc'], c: ['diem-don', 'gia', 'lich'], d: [] })
    expect(items[3]).toMatchObject({ next: '2027-01-02', priceFrom: 3_000_000, places: ['Sapa'] })
  })

  it('finds by code, name, place and pickup area without accents', () => {
    const search = (q: string) => ids(filterTourList(items, f({ q }), today))
    expect(search('mv_ths_tq_001')).toEqual(['a'])
    expect(search('le ba quy chau')).toEqual(['a'])
    expect(search('hong kong')).toEqual(['b', 'c'])
    expect(search('hồng kông')).toEqual(['b', 'c'])
  })

  it('every number equals what its button shows', () => {
    const stats = tourListStats(items, 'INTERNATIONAL')
    expect(stats.published).toBe(filterTourList(items, f({ tt: 'hien' }), today).length)
    for (const gap of TOUR_GAPS) expect(stats.gaps[gap]).toBe(filterTourList(items, f({ thieu: gap }), today).length)
    for (const params of [{}, { tt: 'hien' }, { q: 'hong' }] as Record<string, string>[]) {
      const counts = placeCounts(items, f(params), today)
      for (const p of counts.places) expect(p.count).toBe(filterTourList(items, f({ ...params, noi: p.value }), today).length)
    }
    expect(placeCounts(items, f(), today).places.map((p) => [p.label, p.count])).toEqual([['Hồng Kông', 2], ['Trung Quốc', 2]])
  })

  it('filters by departure date, dated and repeating', () => {
    const on = (params: Record<string, string>) => ids(filterTourList(items, f(params), today))
    expect(on({ di: '7' })).toEqual([])
    expect(on({ di: '30' })).toEqual(['a'])
    expect(on({ di: 'khoang', tu: '2027-02-01' })).toEqual(['b'])
    // The row shows the day that matched, not today's nearest one.
    expect(filterTourList(items, f({ market: 'DOMESTIC', di: 'khoang', tu: '2027-06-01' }), today)[0].next).toBe('2027-06-05')
    expect(on({ di: 'khoang', tu: '2027-01-11', den: '2027-02-28' })).toEqual([])
    expect(on({ di: 'khoang' })).toEqual(['a', 'b', 'c'])
    expect(on({ market: 'DOMESTIC', di: '7' })).toEqual(['d'])
    // Saturdays only: Monday to Friday has none.
    expect(on({ market: 'DOMESTIC', di: 'khoang', tu: '2027-01-04', den: '2027-01-08' })).toEqual([])
    expect(on({ market: 'DOMESTIC', di: 'khoang', tu: '2027-06-01', den: '2027-06-30' })).toEqual(['d'])
  })

  it('sorts by nearest date, or price with unpriced tours last', () => {
    const intl = items.filter((t) => t.market === 'INTERNATIONAL')
    expect(ids(sortTourList(intl))).toEqual(['a', 'b', 'c'])
    expect(ids(sortTourList([...intl].reverse(), 'gia-giam'))).toEqual(['a', 'b', 'c'])
  })

  it('keeps the filters in the address and on the way back from a tour', () => {
    const params = { market: 'DOMESTIC', q: 'sapa', noi: 'sapa', di: 'khoang', tu: '2027-01-01', den: '2027-02-01', tt: 'nhap', thieu: 'anh', sap: 'moi', trang: '2' }
    expect(tourListQuery(f(params))).toEqual({ ...params, ncc: undefined })
    expect(tourListBackHref(new URLSearchParams(params).toString(), 'INTERNATIONAL')).toBe(`/admin/tour-ghep?${new URLSearchParams(params)}`)
    expect(tourListBackHref(undefined, 'DOMESTIC')).toBe('/admin/tour-ghep?market=DOMESTIC')
    expect(tourListBackHref('https://evil.example/?q=x', 'DOMESTIC')).toMatch(/^\/admin\/tour-ghep\?market=/)
    expect(f({ tt: 'x', thieu: 'y', ncc: "1' or 1=1", tu: '2027-01-01', trang: '0' })).toMatchObject({ status: undefined, gap: undefined, supplier: undefined, from: undefined, page: 1 })
  })

  it('counts grouping suggestions like the suggestion page', () => {
    const tours = groupToursSeed.map((t, i) => ({ ...t, id: `s${i}` }))
    const expected = pendingSuggestions(tours as never).length
    expect(expected).toBeGreaterThan(0)
    expect(countPendingSuggestions(tours.map((t) => ({ ...t, compareSkip: t.spec?.compareSkip ?? [] })) as never)).toBe(expected)
  })
})
