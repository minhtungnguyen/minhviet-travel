import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { SectionHeading } from '@/components/homepage/section-heading'
import { Reveal } from '@/components/homepage/reveal'
import { Button } from '@/components/ui/button'
import { ArticleCard } from '@/components/content/article-card'
import { getLatestArticles } from '@/lib/content/content-public'
import { CONTENT_BASE_PATH } from '@/constants/content'

/**
 * Homepage news block: the newest Content Hub articles (plus the existing
 * insurance guides until enough hub articles are published). Renders
 * nothing if there is nothing to show, so it can never leave an empty band.
 */
export async function LatestNewsSection() {
  const articles = await getLatestArticles(3)
  if (articles.length === 0) return null

  return (
    <section className="section-py-md border-t border-border bg-mv-mist-blue/30" aria-labelledby="latest-news-heading">
      <div className="container-mv">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <SectionHeading
            headingId="latest-news-heading"
            eyebrow="Tin tức & Cẩm nang"
            title="Kinh nghiệm du lịch từ Minh Việt"
            description="Tin tức, kinh nghiệm và thủ tục du lịch do đội ngũ Minh Việt Travel biên soạn."
            className="max-w-2xl"
          />
          <Button variant="outline" size="default" className="hidden shrink-0 md:inline-flex" render={<Link href={CONTENT_BASE_PATH} />}>
            Xem tất cả bài viết <ArrowRight className="size-4" />
          </Button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article, index) => (
            <Reveal key={article.key} delay={index * 0.06}>
              <ArticleCard article={article} />
            </Reveal>
          ))}
        </div>

        <div className="mt-8 md:hidden">
          <Button variant="outline" size="default" className="w-full" render={<Link href={CONTENT_BASE_PATH} />}>
            Xem tất cả bài viết <ArrowRight className="size-4" />
          </Button>
        </div>
      </div>
    </section>
  )
}
