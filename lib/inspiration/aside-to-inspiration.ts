import type { ConsultationAsideContent } from '@/types/homepage'
import type { TravelInspirationItem } from '@/types/inspiration'
import type { HomepageInspirationResolution } from '@/lib/inspiration/inspiration-demo-data'

const STAMP = '2026-11-30T00:00:00.000Z'

function item(
  id: string,
  fields: Pick<TravelInspirationItem, 'title' | 'excerpt' | 'category' | 'coverImage' | 'ctaLabel' | 'ctaUrl'> &
    Partial<TravelInspirationItem>,
): TravelInspirationItem {
  return {
    id,
    slug: id,
    type: 'JOURNEY_STORY',
    status: 'PUBLISHED',
    tags: [],
    coverImageAlt: fields.coverImage.alt,
    priority: 0,
    featured: false,
    locale: 'vi',
    createdAt: STAMP,
    updatedAt: STAMP,
    ...fields,
  }
}

/** Maps the Admin-edited right column onto the existing inspiration card components. */
export function asideToInspiration(aside: ConsultationAsideContent): HomepageInspirationResolution {
  const { featured } = aside
  const videoUrl = featured.videoUrl.trim()
  return {
    sectionTitle: aside.eyebrow,
    sectionSubtitle: aside.eyebrow,
    featured: item('aside-featured', {
      type: 'FEATURED_VIDEO',
      featured: true,
      title: featured.title,
      subtitle: featured.description || undefined,
      excerpt: featured.description,
      category: featured.category,
      coverImage: featured.image,
      videoUrl: videoUrl || null,
      ctaLabel: featured.link.label,
      ctaUrl: featured.link.href,
    }),
    supporting: aside.cards.map((card) =>
      item(`aside-${card.id}`, {
        title: card.title,
        excerpt: card.excerpt,
        category: card.category,
        coverImage: card.image,
        ctaLabel: card.link.label,
        ctaUrl: card.link.href,
      }),
    ),
  }
}
