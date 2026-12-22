import Link from 'next/link'
import { ArrowRight, Route } from 'lucide-react'
import { SampleProgramCard } from '@/components/custom-tour/sample-program-card'
import { TourCard } from '@/components/group-tours/tour-card'
import { SectionTitle } from '@/components/service-page/service-ui'
import { groupTourProductType, productTagKey, type PublicProductTags } from '@/lib/product-tags/product-ref'
import { getPublicProductTags } from '@/lib/product-tags/public'
import type { PublicArticleDetail } from '@/lib/content/content-public'
import { getArticleTours, type ArticleTours } from '@/lib/related-tours/get-related-tours'
import { PLACE_TOKEN } from '@/lib/related-tours/content'
import { placeNames } from '@/lib/related-tours/match'
import { cn } from '@/lib/utils'

/**
 * "Tour đến nơi này" under an article: Minh Việt's own tours to the place
 * the story is about. Texts and switch: Admin → Nội dung trang → "Tour theo
 * địa danh dưới bài viết". Renders nothing when no place is clear.
 */
export async function ArticleTours({ article }: { article: PublicArticleDetail }) {
  const found = await getArticleTours(article)
  if (!found) return null
  return <ArticleToursView {...found} tags={found.tours.length ? await getPublicProductTags() : {}} />
}

/** Adds the place to the contact link, so the request says where the customer wants to go. */
function customHref(href: string, names: string): string {
  const [path, hash] = href.split('#')
  if (!/^\/contact(\?|$)/.test(path)) return href
  return `${path}${path.includes('?') ? '&' : '?'}dia-danh=${encodeURIComponent(names)}${hash ? `#${hash}` : ''}`
}

export function ArticleToursView({ content, samples, places, tours, programs, showCustom, tags }: ArticleTours & { tags: PublicProductTags }) {
  const names = placeNames(places)
  const say = (s: string) => s.replaceAll(PLACE_TOKEN, names)
  const count = tours.length + programs.length + (showCustom ? 1 : 0)
  const { block, customCard } = content

  // No tour to this place yet: one wide band, not a lone card under a heading that promises tours.
  if (tours.length + programs.length === 0) {
    return (
      <section aria-labelledby="tour-den-noi-nay" className="border-t border-border bg-white py-12 lg:py-16">
        <div className="container-mv">
          <div className="flex flex-col gap-6 rounded-3xl bg-gradient-to-br from-mv-deep-navy to-mv-royal p-7 text-white shadow-soft sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <h2 id="tour-den-noi-nay" className="text-balance font-display text-2xl leading-snug font-bold lg:text-3xl">{say(customCard.title)}</h2>
              {customCard.text && <p className="mt-3 leading-relaxed text-white/80">{say(customCard.text)}</p>}
            </div>
            <Link
              href={customHref(customCard.href, names)}
              data-track="cta-click"
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-white px-6 py-3 font-semibold text-mv-deep-navy transition-colors hover:bg-mv-mist-blue lg:self-auto"
            >
              {customCard.button} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section aria-labelledby="tour-den-noi-nay" className="border-t border-border bg-white py-12 lg:py-16">
      <div className="container-mv">
        <div id="tour-den-noi-nay">
          <SectionTitle eyebrow={block.eyebrow} title={say(block.title)} description={say(block.intro) || undefined} />
        </div>
        <ul className={cn('mt-8 grid gap-6', count === 1 ? 'max-w-md' : 'sm:grid-cols-2', count >= 3 && 'lg:grid-cols-3', count === 2 && 'max-w-4xl')}>
          {tours.map((t) => (
            <li key={t.id}>
              <TourCard tour={t} popularity={tags[productTagKey(groupTourProductType(t.market), t.slug)]} />
            </li>
          ))}
          {programs.map((p) => (
            <li key={p.slug}>
              <SampleProgramCard program={p} priceNote={samples.listing.priceNote} ctaLabel={samples.listing.cardCta} />
            </li>
          ))}
          {showCustom && (
            <li>
              <div className="flex h-full flex-col justify-center rounded-3xl bg-gradient-to-br from-mv-deep-navy to-mv-royal p-7 text-white shadow-soft">
                <span className="grid size-12 place-items-center rounded-2xl bg-white/10 text-mv-gold-light">
                  <Route className="size-6" aria-hidden />
                </span>
                <h3 className="mt-5 text-balance font-display text-xl leading-snug font-bold">{say(customCard.title)}</h3>
                {customCard.text && <p className="mt-3 text-sm leading-relaxed text-white/80">{say(customCard.text)}</p>}
                <Link
                  href={customHref(customCard.href, names)}
                  data-track="cta-click"
                  className="mt-6 inline-flex items-center gap-2 self-start rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-mv-deep-navy transition-colors hover:bg-mv-mist-blue"
                >
                  {customCard.button} <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </li>
          )}
        </ul>
      </div>
    </section>
  )
}
