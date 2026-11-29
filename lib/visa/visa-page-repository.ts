import 'server-only'
import { cache } from 'react'
import { visaPageContentSchema, visaPageContentSeed, type VisaPageContent } from '@/lib/visa/visa-page-content'

/**
 * The one seam /visa reads its text and images from.
 *
 * Today it returns the seed in lib/visa/visa-page-content.ts. When the
 * shared Admin page editor lands (cms_pages slug `visa`), only the body of
 * this function changes, to `getCmsPageContent('visa', schema, seed)`:
 * published sections override the seed key by key, invalid ones fall back.
 */
export const getVisaPageContent = cache(async (): Promise<VisaPageContent> => {
  return visaPageContentSchema.parse(visaPageContentSeed)
})
