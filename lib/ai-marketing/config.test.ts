import { describe, expect, it } from 'vitest'
import { newsMaxAgeOf, normalizeDomain, parseSourceInput, parseTopicInput, urlMatchesDomain, weeklyPlan } from '@/lib/ai-marketing/config'

describe('Trợ lý truyền thông: sources and topics', () => {
  it('turns what people paste into a bare domain', () => {
    expect(normalizeDomain('https://www.Japan.travel/vi/news?x=1')).toBe('japan.travel')
    expect(normalizeDomain('news.baohaiphong.vn')).toBe('news.baohaiphong.vn')
    expect(normalizeDomain('vietnamairlines.com:443/')).toBe('vietnamairlines.com')
    expect(normalizeDomain('localhost')).toBeNull()
    expect(normalizeDomain('bad domain.com')).toBeNull()
    expect(normalizeDomain('')).toBeNull()
  })

  it('accepts sub-domains of an approved source, not look-alikes', () => {
    expect(urlMatchesDomain('https://news.baohaiphong.vn/a', 'baohaiphong.vn')).toBe(true)
    expect(urlMatchesDomain('https://www.japan.travel/x', 'japan.travel')).toBe(true)
    expect(urlMatchesDomain('https://fakejapan.travel/x', 'japan.travel')).toBe(false)
    expect(urlMatchesDomain('not a url', 'japan.travel')).toBe(false)
  })

  it('validates a source', () => {
    expect(parseSourceInput({ domain: 'https://visaforchina.cn/', name: 'Thị thực TQ', tier: 'official' })).toEqual({ ok: true, value: { domain: 'visaforchina.cn', name: 'Thị thực TQ', tier: 'official', note: null } })
    expect(parseSourceInput({ domain: 'x', name: 'A', tier: 'official' }).ok).toBe(false)
    expect(parseSourceInput({ domain: 'a.com', name: '', tier: 'official' }).ok).toBe(false)
    expect(parseSourceInput({ domain: 'a.com', name: 'A', tier: 'blog' }).ok).toBe(false)
  })

  it('validates a topic and keeps the owner channel order', () => {
    const r = parseTopicInput({ title: 'Visa Hàn', brief: '', productArea: 'visa', linkPath: '/visa', postsPerWeek: '2', newsMaxAgeDays: '3', channels: ['zalo', 'web', 'myspace'] })
    expect(r).toEqual({ ok: true, value: { title: 'Visa Hàn', brief: '', productArea: 'visa', linkPath: '/visa', postsPerWeek: 2, newsMaxAgeDays: 3, channels: ['web', 'zalo'] } })
    expect(parseTopicInput({ title: 'X', brief: '', productArea: 'visa', linkPath: 'visa', postsPerWeek: 1, newsMaxAgeDays: 10, channels: ['web'] }).ok).toBe(false)
    expect(parseTopicInput({ title: 'X', brief: '', productArea: 'visa', linkPath: '', postsPerWeek: 21, newsMaxAgeDays: 10, channels: ['web'] }).ok).toBe(false)
    expect(parseTopicInput({ title: 'X', brief: '', productArea: 'visa', linkPath: '', postsPerWeek: 1, newsMaxAgeDays: 10, channels: [] }).ok).toBe(false)
    for (const days of [0, 31, '', 2.5]) expect(parseTopicInput({ title: 'X', brief: '', productArea: 'visa', linkPath: '', postsPerWeek: 1, newsMaxAgeDays: days, channels: ['web'] }).ok).toBe(false)
    expect([newsMaxAgeOf(3), newsMaxAgeOf(undefined), newsMaxAgeOf(99)]).toEqual([3, 10, 10])
  })

  it('compares the weekly plan with 3 drafts a day', () => {
    expect(weeklyPlan([{ postsPerWeek: 20, isActive: true }, { postsPerWeek: 1, isActive: true }, { postsPerWeek: 5, isActive: false }])).toEqual({ planned: 21, target: 21, perDay: 3, gap: 0 })
  })
})
