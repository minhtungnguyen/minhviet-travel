import { describe, expect, it } from 'vitest'
import {
  computeShowroomStats,
  foldText,
  hasActiveFilters,
  matchAreaIds,
  pageWindow,
  parseShowroomAdminFilters,
  rangeLabel,
  searchWords,
  showroomAdminHref,
} from '@/lib/showroom/admin-filters'

describe('parseShowroomAdminFilters', () => {
  it('reads every hotel filter from the URL', () => {
    const f = parseShowroomAdminFilters({
      kind: 'HOTEL',
      q: ' sapa ',
      'khu-vuc': 'sapa',
      loai: 'resort',
      sao: 'chua',
      ncc: '3F2504E0-4F89-11D3-9A0C-0305E82C3301',
      tt: 'hien',
      anh: 'thieu',
      trang: '3',
    })
    expect(f).toEqual({
      kind: 'HOTEL',
      q: 'sapa',
      area: 'sapa',
      group: undefined,
      type: 'RESORT',
      stars: 'chua',
      supplier: '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
      status: 'hien',
      missingPhotos: true,
      page: 3,
    })
  })

  it('drops unknown or unsafe values and hotel-only filters on cruises', () => {
    const f = parseShowroomAdminFilters({ kind: 'CRUISE', loai: 'RESORT', sao: '5', ncc: 'x', 'khu-vuc': 'Hạ Long,(', tt: 'xoa', trang: '-2', nhom: 'song' })
    expect(f.kind).toBe('CRUISE')
    expect(f.type).toBeUndefined()
    expect(f.stars).toBeUndefined()
    expect(f.supplier).toBeUndefined()
    expect(f.area).toBeUndefined()
    expect(f.status).toBeUndefined()
    expect(f.page).toBe(1)
    expect(f.group).toBe('song')
  })

  it('defaults to cruises, page 1, no filters', () => {
    const f = parseShowroomAdminFilters({})
    expect(f.kind).toBe('CRUISE')
    expect(hasActiveFilters(f)).toBe(false)
  })
})

describe('showroomAdminHref', () => {
  const f = parseShowroomAdminFilters({ kind: 'HOTEL', loai: 'resort', trang: '2' })

  it('keeps filters and resets to page 1 on a filter change', () => {
    expect(showroomAdminHref(f, { stars: '5' })).toBe('/admin/showroom?kind=HOTEL&loai=resort&sao=5')
  })

  it('keeps the page when only the page changes', () => {
    expect(showroomAdminHref(f, { page: 3 })).toBe('/admin/showroom?kind=HOTEL&loai=resort&trang=3')
  })

  it('round-trips through the parser', () => {
    const g = parseShowroomAdminFilters({ kind: 'HOTEL', q: 'hạ long', sao: '1-2', anh: 'thieu', tt: 'nhap' })
    const back = parseShowroomAdminFilters(Object.fromEntries(new URLSearchParams(showroomAdminHref(g).split('?')[1])))
    expect(back).toEqual(g)
  })
})

describe('search', () => {
  it('folds Vietnamese accents', () => {
    expect(foldText('  Bãi Cháy - Quảng  Ninh ')).toBe('bai chay - quang ninh')
    expect(foldText('Đà Nẵng')).toBe('da nang')
  })

  it('splits into words with an accent-free slug form and strips PostgREST syntax', () => {
    expect(searchWords('Hạ Long, (resort)*')).toEqual([
      { name: 'Hạ', slug: 'ha' },
      { name: 'Long', slug: 'long' },
      { name: 'resort', slug: 'resort' },
    ])
    expect(searchWords('a b c d e f g')).toHaveLength(5)
    expect(searchWords('   ')).toEqual([])
  })

  it('matches area names without accents', () => {
    const areas = [
      { id: '1', name: 'Bãi Cháy - Quảng Ninh' },
      { id: '2', name: 'Sapa' },
      { id: '3', name: 'Đà Nẵng' },
    ]
    expect(matchAreaIds(areas, 'chay')).toEqual(['1'])
    expect(matchAreaIds(areas, 'nẵng')).toEqual(['3'])
    expect(matchAreaIds(areas, '')).toEqual([])
  })
})

describe('computeShowroomStats', () => {
  it('counts statuses, unverified stars and thin galleries', () => {
    const stats = computeShowroomStats([
      { id: 'a', status: 'PUBLISHED', starRating: 5, starBasis: 'OFFICIAL', hasEnoughPhotos: true },
      { id: 'b', status: 'PUBLISHED', starRating: null, starBasis: null, hasEnoughPhotos: false },
      { id: 'c', status: 'DRAFT', starRating: 4, starBasis: 'UNVERIFIED', hasEnoughPhotos: true },
      { id: 'd', status: 'ARCHIVED', starRating: 3, starBasis: 'SUPPLIER', hasEnoughPhotos: false },
    ])
    expect(stats).toEqual({ total: 4, published: 2, draft: 1, archived: 1, unverifiedStars: 2, missingPhotos: 2, missingPhotoIds: ['b', 'd'] })
  })
})

describe('paging', () => {
  it('labels the visible range', () => {
    expect(rangeLabel(1, 23)).toBe('1–20 trên 23')
    expect(rangeLabel(2, 23)).toBe('21–23 trên 23')
    expect(rangeLabel(1, 0)).toBe('0 kết quả')
  })

  it('shows first, last and neighbours with gaps', () => {
    expect(pageWindow(1, 1)).toEqual([1])
    expect(pageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10])
    expect(pageWindow(2, 3)).toEqual([1, 2, 3])
  })
})
