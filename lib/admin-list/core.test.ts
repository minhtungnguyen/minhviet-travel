import { describe, expect, it } from 'vitest'
import { isIsoDate, listHref, matchesWords, pageOf, pageParam, pageWindow, rangeLabel, slugText } from '@/lib/admin-list/core'

describe('bộ danh sách Admin dùng chung', () => {
  it('starts again at page 1 when a filter changes, keeps the rest', () => {
    const query = { market: 'DOMESTIC', q: 'hà giang', trang: '3' }
    expect(listHref('/a', query, { noi: 'sapa' })).toBe('/a?market=DOMESTIC&q=h%C3%A0+giang&noi=sapa')
    expect(listHref('/a', query, { trang: '4' })).toContain('trang=4')
    expect(listHref('/a', { q: 'x' }, { q: undefined })).toBe('/a')
  })

  it('finds words in any order without accents', () => {
    expect(matchesWords(['Đài Loan: Cao Hùng – Đài Bắc', undefined], 'dai bac  cao HUNG')).toBe(true)
    expect(matchesWords(['Đài Loan'], 'dai han')).toBe(false)
    expect(matchesWords(['Đài Loan'], '  ')).toBe(true)
    expect(slugText('Hồng Kông')).toBe('hong-kong')
  })

  it('cuts pages and brings a page past the end back to the last one', () => {
    const rows = Array.from({ length: 60 }, (_, i) => i)
    expect(pageOf(rows, 3)).toMatchObject({ page: 3, pages: 3, rows: rows.slice(50) })
    expect(pageOf(rows, 99).page).toBe(3)
    expect(pageOf([], 5)).toMatchObject({ page: 1, pages: 1, rows: [] })
    expect(rangeLabel(3, 60)).toBe('51–60 trên 60')
    expect(pageWindow(5, 40)).toEqual([1, null, 4, 5, 6, null, 40])
  })

  it('drops malformed values', () => {
    expect([pageParam('-2'), pageParam('abc'), pageParam('7')]).toEqual([1, 1, 7])
    expect([isIsoDate('2027-02-30'), isIsoDate('2027-02-28'), isIsoDate('27/2')]).toEqual([false, true, false])
  })
})
