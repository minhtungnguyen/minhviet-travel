import { revalidateTag } from 'next/cache'

/**
 * Data cache for the public website's reads of Supabase.
 *
 * Every render of a public page used to ask Supabase again, although tours,
 * hotels, articles and Q&A change a few times a day. `publicDataFetch(tag)`
 * is given to the cookie-less anon client: Next then keeps each answer for
 * PUBLIC_DATA_SECONDS, and an Admin save drops it at once with
 * `expirePublicData(tag)`. Only HTTP 200 answers are kept, so a failure is
 * asked again next time.
 *
 * Rule for new modules: a table read here must call `expirePublicData` in
 * every place that writes it. Only rows edited straight in SQL wait for the
 * time limit. Never use it for a signed-in client.
 */

export const PUBLIC_DATA_SECONDS = 1800

export type PublicDataTag = 'group-tours' | 'showroom' | 'product-tags' | 'content' | 'faq' | 'visa' | 'custom-tours' | 'student-tours'
const cacheTag = (tag: PublicDataTag) => `public-data:${tag}`

/**
 * Changes at every start of the server. `next build` keeps answers in
 * .next/cache and expired tags live in memory only, so without it a deploy or
 * restart could bring old prices back.
 */
export const PROCESS_START = String(Math.round(performance.timeOrigin))

const STEP_MS = 10 * 60_000
const ISO_TIME = /20\d\d-\d\d-\d\dT\d\d(?::|%3A)\d\d(?::|%3A)\d\d(?:\.\d+)?Z/gi

/**
 * "published_at <= now" puts a new time in the address on every request, so
 * nothing would ever be reused. Times are rounded UP to the next 10 minutes;
 * the row-level policy still compares with the database's own clock, so an
 * article scheduled for later is never shown early.
 */
export function steadyTimes(url: string): string {
  return url.replace(ISO_TIME, (raw) => {
    const time = Date.parse(decodeURIComponent(raw))
    return Number.isNaN(time) ? raw : encodeURIComponent(new Date(Math.ceil(time / STEP_MS) * STEP_MS).toISOString())
  })
}

/** `global.fetch` for a cookie-less anon Supabase client. */
export function publicDataFetch(tag: PublicDataTag): typeof fetch {
  return (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const method = (init?.method ?? 'GET').toUpperCase()
    // Free-text searches are all different: keeping them only fills the disk.
    if (method !== 'GET' || url.includes('search_text=')) return fetch(input, init)
    const headers = new Headers(init?.headers)
    headers.set('x-started-at', PROCESS_START)
    return fetch(steadyTimes(url), { ...init, headers, next: { revalidate: PUBLIC_DATA_SECONDS, tags: [cacheTag(tag)] } })
  }
}

/** The tag to put on an `unstable_cache` built from these reads. */
export const publicDataCacheTag = cacheTag

/** After a write (server action or route handler): the next visitor gets the new data. */
export function expirePublicData(...tags: PublicDataTag[]) {
  for (const tag of tags) revalidateTag(cacheTag(tag), { expire: 0 })
}

const API_WRITES: [prefix: string, tag: PublicDataTag][] = [
  ['/api/v1/content/', 'content'],
  ['/api/v1/seo/', 'content'],
  ['/api/v1/media/', 'content'],
  ['/api/v1/cms/faq', 'faq'],
  ['/api/v1/master-data/countries', 'group-tours'],
]

/** What a write through /api/v1 makes out of date (shared/http/handle-route.ts). */
export function tagsForApiWrite(method: string, pathname: string): PublicDataTag[] {
  if (method === 'GET' || method === 'HEAD') return []
  return API_WRITES.filter(([prefix]) => pathname.startsWith(prefix)).map(([, tag]) => tag)
}
