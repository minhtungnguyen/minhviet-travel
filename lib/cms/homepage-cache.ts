/**
 * Shared between the public reader (`lib/cms/client.ts`) and the admin
 * CMS server actions that must invalidate it after a publish/archive.
 */
export const HOMEPAGE_CMS_CACHE_TAG = 'cms-page:home' // = cmsPageCacheTag('home')

/** On every cached CMS page: the general CMS editor and /api/v1/cms save any page, not only the homepage. */
export const ALL_CMS_PAGES_CACHE_TAG = 'cms-pages'

/** Fallback refresh interval if an on-demand revalidation is ever missed. */
export const HOMEPAGE_CMS_REVALIDATE_SECONDS = 300

/**
 * The homepage reads what is published in Admin → Nội dung trang (and
 * shows the built-in content for anything not published, so an empty CMS
 * changes nothing). `CMS_HOMEPAGE_SOURCE=seed` is an emergency switch back
 * to the built-in content only.
 */
export function isHomepageCmsEnabled(): boolean {
  return process.env.CMS_HOMEPAGE_SOURCE !== 'seed'
}

/**
 * For Route Handlers (the `/api/v1/cms/**` write endpoints), where
 * `updateTag` is not allowed: expire the cached CMS pages immediately.
 * Server actions use `updateTag(...)` instead.
 */
export async function expireHomepageCmsCache(): Promise<void> {
  const { revalidateTag } = await import('next/cache')
  revalidateTag(HOMEPAGE_CMS_CACHE_TAG, { expire: 0 })
  revalidateTag(ALL_CMS_PAGES_CACHE_TAG, { expire: 0 })
}
