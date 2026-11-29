/**
 * Shared between the public reader (`lib/cms/client.ts`) and the admin
 * CMS server actions that must invalidate it after a publish/archive.
 */
export const HOMEPAGE_CMS_CACHE_TAG = 'cms-page:home' // = cmsPageCacheTag('home')

/** Fallback refresh interval if an on-demand revalidation is ever missed. */
export const HOMEPAGE_CMS_REVALIDATE_SECONDS = 300

/**
 * Opt-in switch so deploying this code changes nothing on the live site
 * until someone sets `CMS_HOMEPAGE_SOURCE=database` (Vercel env var).
 * Any other value, or unset, keeps the homepage on the static seed.
 */
export function isHomepageCmsEnabled(): boolean {
  return process.env.CMS_HOMEPAGE_SOURCE === 'database'
}

/**
 * For Route Handlers (the `/api/v1/cms/**` write endpoints), where
 * `updateTag` is not allowed: expire the homepage CMS cache immediately.
 * Server actions use `updateTag(HOMEPAGE_CMS_CACHE_TAG)` instead.
 */
export async function expireHomepageCmsCache(): Promise<void> {
  const { revalidateTag } = await import('next/cache')
  revalidateTag(HOMEPAGE_CMS_CACHE_TAG, { expire: 0 })
}
