import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { SectionTitle } from '@/components/service-page/service-ui'
import { FlightArticleCard } from '@/components/flight/flight-article-card'
import type { InsuranceLandingContent, InsuranceArticleTeaser } from '@/types/insurance'

/** Reuses `FlightArticleCard` — `InsuranceArticleTeaser` is the same `FlightArticle` shape, same reuse Combo already established for its own article rail. */
export function InsuranceArticlesSection({ content, articles }: { content: InsuranceLandingContent['articles']; articles: InsuranceArticleTeaser[] }) {
  if (articles.length === 0) return null

  return (
    <section className="section-py-lg bg-white">
      <div className="container-mv">
        <SectionTitle eyebrow={content.eyebrow} title={content.title} description={content.description} center />

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <FlightArticleCard key={article.id} article={article} />
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <Link href="/insurance/kien-thuc" className="link-underline inline-flex items-center gap-1.5 text-sm font-semibold text-mv-journey-blue">
            Xem tất cả bài viết <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}
