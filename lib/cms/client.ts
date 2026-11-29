import 'server-only'
import { cache } from 'react'
import { homepageContentSeed } from '@/lib/cms/content/homepage.seed'
import { homepageContentSchema } from '@/lib/cms/schema'
import { isHomepageCmsEnabled } from '@/lib/cms/homepage-cache'
import { getCmsPageContent } from '@/lib/cms/page-content'
import type { HomepageContent } from '@/types/homepage'

/**
 * The single seam every homepage section server component reads from.
 * Always starts from the validated static seed; unless `CMS_HOMEPAGE_SOURCE`
 * is `seed` (emergency switch), what is published in Admin → Nội dung trang → Trang chủ is
 * layered on top (lib/cms/page-content.ts, same rules as every other
 * editable page: invalid sections keep the seed, a DB failure gives the seed).
 *
 * `cache()` de-dupes the work across the multiple section components that
 * each read their own slice of the same content within one render pass.
 */
export const getHomepageContent = cache(async (): Promise<HomepageContent> => {
  if (!isHomepageCmsEnabled()) return homepageContentSchema.parse(homepageContentSeed as unknown)
  return (await getCmsPageContent('home')) as HomepageContent
})
