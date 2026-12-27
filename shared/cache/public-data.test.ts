import { afterEach, describe, expect, it, vi } from 'vitest'
import { PUBLIC_DATA_SECONDS, publicDataFetch, steadyTimes, tagsForApiWrite } from '@/shared/cache/public-data'

afterEach(() => vi.unstubAllGlobals())

describe('steadyTimes', () => {
  it('rounds "now" up, so requests a minute apart share one address', () => {
    const at = (t: string) => `https://x.supabase.co/rest/v1/content_articles?published_at=lte.${encodeURIComponent(t)}&status=eq.PUBLISHED`
    const a = steadyTimes(at('2026-12-27T08:01:02.345Z'))
    expect(a).toBe(at('2026-12-27T08:10:00.000Z'))
    expect(steadyTimes(at('2026-12-27T08:09:59.000Z'))).toBe(a)
    expect(steadyTimes(at('2026-12-27T08:10:00.001Z'))).not.toBe(a)
  })
  it('leaves plain dates alone', () => {
    const url = 'https://x.supabase.co/rest/v1/group_tour_departures?departure_date=gte.2026-12-27'
    expect(steadyTimes(url)).toBe(url)
  })
})

describe('publicDataFetch', () => {
  const call = async (url: string, init?: RequestInit) => {
    const spy = vi.fn(async (_url: string, _init?: RequestInit) => new Response('[]'))
    vi.stubGlobal('fetch', spy)
    await publicDataFetch('content')(url, init)
    return spy.mock.calls[0][1] as (RequestInit & { next?: { revalidate: number; tags: string[] } }) | undefined
  }
  it('keeps reads under the tag', async () => {
    expect((await call('https://x/rest/v1/content_articles?select=id'))?.next).toEqual({ revalidate: PUBLIC_DATA_SECONDS, tags: ['public-data:content'] })
  })
  it('never keeps writes or free-text searches', async () => {
    expect((await call('https://x/rest/v1/rpc/f', { method: 'POST' }))?.next).toBeUndefined()
    expect((await call('https://x/rest/v1/content_articles?search_text=ilike.%25a%25'))?.next).toBeUndefined()
  })
})

describe('tagsForApiWrite', () => {
  it('expires what the write touches, and nothing for a read', () => {
    expect(tagsForApiWrite('PATCH', '/api/v1/content/articles/1')).toEqual(['content'])
    expect(tagsForApiWrite('POST', '/api/v1/cms/faqs')).toEqual(['faq'])
    expect(tagsForApiWrite('GET', '/api/v1/content/articles')).toEqual([])
    expect(tagsForApiWrite('POST', '/api/v1/suppliers/1')).toEqual([])
  })
})
