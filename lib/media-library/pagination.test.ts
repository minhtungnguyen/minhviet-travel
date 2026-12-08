import { describe, expect, it } from 'vitest'
import { mediaPageHref, pageList, sanitizeMediaSearch, shownRange, totalPages } from './pagination'

describe('media library pagination', () => {
  it('counts pages for the 108 files on production', () => {
    expect(totalPages(108, 48)).toBe(3)
    expect(totalPages(0, 48)).toBe(1)
  })

  it('labels the shown range so the count matches what is on screen', () => {
    expect(shownRange(1, 48, 108, 48)).toEqual({ from: 1, to: 48 })
    expect(shownRange(3, 48, 108, 12)).toEqual({ from: 97, to: 108 })
    expect(shownRange(4, 48, 108, 0)).toBeNull()
  })

  it('draws every page when there are few, gaps when there are many', () => {
    expect(pageList(2, 3)).toEqual([1, 2, 3])
    expect(pageList(1, 20)).toEqual([1, 2, null, 20])
    expect(pageList(10, 20)).toEqual([1, null, 9, 10, 11, null, 20])
    expect(pageList(3, 20)).toEqual([1, 2, 3, 4, null, 20])
  })

  it('keeps folder and search in page links', () => {
    expect(mediaPageHref({ page: 1 })).toBe('/admin/media')
    expect(mediaPageHref({ page: 2, folderId: 'f1', search: ' hạ long ' })).toBe('/admin/media?folderId=f1&search=h%E1%BA%A1+long&page=2')
  })

  it('strips characters that would break the search filter', () => {
    expect(sanitizeMediaSearch('a,b(c)%')).toBe('a b c')
    expect(sanitizeMediaSearch('   ')).toBeNull()
  })
})
