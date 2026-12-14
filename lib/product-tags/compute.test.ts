import { describe, expect, it } from 'vitest'
import { buildMetrics, computeTags, DEFAULT_TAG_CONFIG, tagConfigFromSettings, vnDaySince, type ProductMetrics } from './compute'

const m = (key: string, views: number, interest = 0, booked = 0, type: ProductMetrics['type'] = 'hotel'): ProductMetrics => ({ type, key, views, interest, booked })

describe('computeTags', () => {
  it('tags nothing below the thresholds (thin data, today)', () => {
    expect(computeTags([m('a', 12, 1), m('b', 3)], DEFAULT_TAG_CONFIG)).toEqual([])
  })
  it('keeps top N per tag and per group, highest first', () => {
    const tags = computeTags([m('a', 50), m('b', 80), m('c', 31), m('d', 40), m('e', 29)], DEFAULT_TAG_CONFIG)
    expect(tags.map((t) => [t.key, t.rank])).toEqual([['b', 1], ['a', 2], ['d', 3]])
    expect(tags.every((t) => t.tag === 'most_viewed' && t.label === 'Xem nhiều')).toBe(true)
  })
  it('gives each product one tag: booked > interest > viewed', () => {
    const tags = computeTags([m('a', 100, 10, 4), m('b', 90, 8), m('c', 40)], DEFAULT_TAG_CONFIG)
    expect(Object.fromEntries(tags.map((t) => [t.key, t.tag]))).toEqual({ a: 'most_booked', b: 'most_interest', c: 'most_viewed' })
  })
  it('ranks groups separately', () => {
    const tags = computeTags([m('h', 40, 0, 0, 'hotel'), m('c', 35, 0, 0, 'cruise')], DEFAULT_TAG_CONFIG)
    expect(tags.map((t) => `${t.type}:${t.key}:${t.rank}`)).toEqual(['hotel:h:1', 'cruise:c:1'])
  })
  it('switched off = no tags', () => {
    expect(computeTags([m('a', 1000)], { ...DEFAULT_TAG_CONFIG, enabled: false })).toEqual([])
  })
})

describe('tagConfigFromSettings', () => {
  it('reads values and falls back on junk', () => {
    const c = tagConfigFromSettings([
      { key: 'product_tags.views_min', value: 10 },
      { key: 'product_tags.top_n', value: '0' },
      { key: 'product_tags.interest_min', value: 'abc' },
      { key: 'product_tags.label_most_viewed', value: '  Hot  ' },
      { key: 'product_tags.enabled', value: false },
    ])
    expect(c.views.min).toBe(10)
    expect(c.topN).toBe(1)
    expect(c.interest.min).toBe(5)
    expect(c.labels.most_viewed).toBe('Hot')
    expect(c.enabled).toBe(false)
  })
})

describe('buildMetrics', () => {
  it('sums daily visitors in the window and counts one phone once', () => {
    const daily = [
      { product_type: 'hotel', product_key: 'a', kind: 'view', day: '2026-12-10', visitors: 5 },
      { product_type: 'hotel', product_key: 'a', kind: 'view', day: '2026-11-01', visitors: 99 },
      { product_type: 'hotel', product_key: 'a', kind: 'interest', day: '2026-12-11', visitors: 2 },
      { product_type: 'blog', product_key: 'x', kind: 'view', day: '2026-12-11', visitors: 9 },
    ]
    const booked = [
      { product_type: 'hotel', product_key: 'a', phone: '0912 345 678' },
      { product_type: 'hotel', product_key: 'a', phone: '+84912345678' },
      { product_type: 'hotel', product_key: 'a', phone: '0900000000' },
    ]
    expect(buildMetrics(daily, booked, { viewsSince: '2026-11-15', interestSince: '2026-11-15' })).toEqual([{ type: 'hotel', key: 'a', views: 5, interest: 2, booked: 2 }])
  })
})

describe('vnDaySince', () => {
  it('counts back in Vietnam days, inclusive', () => {
    expect(vnDaySince(1, new Date('2026-12-14T18:00:00Z'))).toBe('2026-12-15')
    expect(vnDaySince(30, new Date('2026-12-14T03:00:00Z'))).toBe('2026-11-15')
  })
})
