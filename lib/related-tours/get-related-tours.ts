import 'server-only'
import { unstable_cache } from 'next/cache'
import { PROCESS_START, publicDataCacheTag } from '@/shared/cache/public-data'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getSamplePrograms } from '@/lib/custom-tour/programs-public'
import type { PublicArticleDetail } from '@/lib/content/content-public'
import type { SampleProgram, SampleProgramsContent } from '@/lib/custom-tour/sample-programs-content'
import { visiblePrograms } from '@/lib/custom-tour/sample-programs-content'
import { hasDates, sortTours, toCardModel, todayInVietnam, type TourCardModel } from '@/lib/group-tours/derive'
import { getGroupTours } from '@/lib/group-tours/repository'
import { RELATED_TOURS_CMS_KEY, type RelatedToursContent } from '@/lib/related-tours/content'
import { groupTourPlaces, programPlaces, relatedTours, type RelatedTours } from '@/lib/related-tours/match'
import { articlePlainText } from '@/lib/related-tours/article-text'

/** Bookable tour cards, shared by every article for 5 minutes (article pages render per request). */
const loadTourCards = unstable_cache(
  async (): Promise<TourCardModel[]> => {
    const today = todayInVietnam()
    const [abroad, home] = await Promise.all([getGroupTours('INTERNATIONAL'), getGroupTours('DOMESTIC')])
    return sortTours([...abroad.tours, ...home.tours].map((t) => toCardModel(t, today)).filter(hasDates))
  },
  ['related-tour-cards', PROCESS_START],
  { tags: [publicDataCacheTag('group-tours')], revalidate: 300 },
)

export type ArticleTours = RelatedTours<TourCardModel, SampleProgram> & { content: RelatedToursContent; samples: SampleProgramsContent }

/** null = switched off, or the article is not clearly about a place. Never breaks the article page. */
export async function getArticleTours(article: PublicArticleDetail): Promise<ArticleTours | null> {
  try {
    const content = (await getCmsPageContent(RELATED_TOURS_CMS_KEY)) as RelatedToursContent
    if (!content.block.enabled) return null
    const [tours, samples] = await Promise.all([loadTourCards(), getSamplePrograms()])
    const found = relatedTours({
      article: { title: article.title, excerpt: article.excerpt, categorySlug: article.category?.slug, parentCategorySlug: article.category?.parent?.slug, body: articlePlainText(article.body) },
      tours: tours.map((item) => ({ item, places: groupTourPlaces(item) })),
      programs: visiblePrograms(samples).map((item) => ({ item, places: programPlaces(item) })),
      extraPlaces: content.places.extra,
      limit: content.block.limit,
      customCard: content.customCard.enabled,
    })
    return found && { ...found, content, samples }
  } catch (error) {
    console.warn('[related-tours] block hidden:', error instanceof Error ? error.message : error)
    return null
  }
}
