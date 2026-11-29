import 'server-only'
import { cache } from 'react'
import { getCmsPageContent } from '@/lib/cms/page-content'
import type { VisaPageContent } from '@/lib/visa/visa-page-content'

/**
 * The one seam /visa reads its text and images from.
 *
 * The seed in lib/visa/visa-page-content.ts, with what is published in
 * Admin → Nội dung trang → Visa (cms_pages slug `visa`) layered on top:
 * published sections override the seed key by key, invalid ones fall back.
 */
export const getVisaPageContent = cache(async (): Promise<VisaPageContent> => {
  return getCmsPageContent('visa')
})
