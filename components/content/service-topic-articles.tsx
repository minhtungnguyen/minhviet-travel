import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ArticleCard } from '@/components/content/article-card'
import { SectionTitle } from '@/components/service-page/service-ui'
import { getServiceTopicArticles } from '@/lib/content/content-public'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { SERVICE_TOPIC_BLOCK_CMS_KEY, type ServiceTopicBlock, type ServiceTopicBlockContent } from '@/lib/content/service-topic-block-content'
import type { PublicArticleCard } from '@/lib/content/content-public'
import { routeForPath } from '@/lib/content/service-topic-routes'
import { cn } from '@/lib/utils'

/**
 * "Bài viết theo dịch vụ" block of a service page. Which page shows which
 * topic: lib/content/service-topic-routes.ts. Texts, on/off and the number
 * of cards: Admin → Nội dung trang → "Bài viết theo trang dịch vụ". Which
 * articles: their "Chủ đề dịch vụ liên quan" in Admin → Tin tức.
 *
 * Renders nothing when switched off or when no published, unexpired article
 * has the topic: no placeholder, no sample card, no "latest news" filler.
 * Server-rendered, plain <a> links (crawlable), images keep their box size.
 */
export async function ServiceTopicArticles({ path, className }: { path: string; className?: string }) {
  const route = routeForPath(path)
  if (!route?.blockKey) return null
  const content = (await getCmsPageContent(SERVICE_TOPIC_BLOCK_CMS_KEY)) as ServiceTopicBlockContent
  const block = content[route.blockKey]
  if (!block?.enabled) return null
  const articles = await getServiceTopicArticles(route.topicKey, block.limit)
  return <ServiceTopicArticlesView block={block} articles={articles} topicKey={route.topicKey} className={className} />
}

/** Markup only (no data access), so it can be previewed with sample cards. */
export function ServiceTopicArticlesView({ block, articles, topicKey, className }: { block: ServiceTopicBlock; articles: PublicArticleCard[]; topicKey: string; className?: string }) {
  if (articles.length === 0) return null
  const headingId = `bai-viet-${topicKey}`

  return (
    <section aria-labelledby={headingId} className={cn('section-py-md bg-white', className)}>
      <div className="container-mv">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div id={headingId}>
            <SectionTitle eyebrow={block.eyebrow} title={block.title} description={block.intro || undefined} />
          </div>
          {block.moreLabel && block.moreHref && (
            <Link href={block.moreHref} className="link-underline inline-flex items-center gap-1.5 text-sm font-semibold text-mv-journey-blue">
              {block.moreLabel} <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>
        <ul className={cn('mt-8 grid gap-6', articles.length === 1 ? 'sm:max-w-md' : 'sm:grid-cols-2', articles.length >= 3 && 'lg:grid-cols-3')}>
          {articles.map((article) => (
            <li key={article.key}>
              <ArticleCard article={article} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
