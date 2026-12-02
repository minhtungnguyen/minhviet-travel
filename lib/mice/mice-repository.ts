import 'server-only'
import { cache } from 'react'
import { getHomepageContent } from '@/lib/cms/client'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { toMiceLandingContent } from '@/lib/mice/mice-landing-adapter'
import type { MiceLandingContent } from '@/types/mice'
import type { MicePageContent } from '@/lib/mice/mice-page-content'

/**
 * /mice content: Admin → Nội dung trang → Sự kiện & MICE (key `mice`),
 * shaped into the `MiceLandingContent` the section components take.
 *
 * Verified stats are merged in from the same `getHomepageContent()` the
 * Homepage already renders (`hero.proofStat`, `trustStrip.stats[0]` = 50+
 * doanh nghiệp) so there is exactly one source of truth. The unverified
 * "300+ chương trình MICE" stat is deliberately excluded.
 */
export const getMicePage = cache(async (): Promise<{ cms: MicePageContent; content: MiceLandingContent }> => {
  const [cms, { hero, trustStrip }] = await Promise.all([getCmsPageContent('mice'), getHomepageContent()])
  const content = toMiceLandingContent(cms)
  return { cms, content: { ...content, verifiedStats: [hero.proofStat, trustStrip.stats[0]].filter(Boolean) } }
})

export const getMiceLandingContent = cache(async (): Promise<MiceLandingContent> => (await getMicePage()).content)
