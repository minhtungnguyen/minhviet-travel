import 'server-only'
import { cache } from 'react'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getGroupTours } from '@/lib/group-tours/repository'
import { homepageTourCards, todayInVietnam } from '@/lib/group-tours/derive'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'

const CMS_KEY = { INTERNATIONAL: 'tour-ghep-quoc-te', DOMESTIC: 'tour-ghep-trong-nuoc' } as const

/** Same cards for the visible homepage section and its structured data, so the two never differ. */
export const getHomepageTourCards = cache(async (market: GroupTourMarket) => {
  const [content, data] = await Promise.all([getCmsPageContent(CMS_KEY[market]), getGroupTours(market)])
  return homepageTourCards(data.tours, todayInVietnam(), content.gifts, undefined, content.pickup, content.quote.ask.label)
})
