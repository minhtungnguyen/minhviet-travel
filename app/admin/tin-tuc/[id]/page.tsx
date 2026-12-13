import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { NewsArticleForm } from '@/components/admin/news/news-article-form'
import { loadAdminNewsArticle } from '@/app/admin/tin-tuc/load'

export const metadata: Metadata = { title: 'Sửa bài viết | Minh Việt Travel Admin' }

export default async function EditNewsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  let ctx: Awaited<ReturnType<typeof loadAdminNewsArticle>>
  try {
    ctx = await loadAdminNewsArticle(id)
  } catch {
    notFound()
  }
  if (!ctx.can.read || !ctx.website) return <AdminUnauthorized />
  const a = ctx.article
  // Promotions have their own editor (deal sticker, deadline, conditions).
  if (a.primaryCategoryId === ctx.dealCategoryId) redirect(`/admin/uu-dai/${a.id}`)
  return (
    <div className="max-w-6xl space-y-4">
      <h1 className="font-display text-2xl font-bold text-foreground">{a.title}</h1>
      <NewsArticleForm
        websiteId={ctx.website.id}
        categories={ctx.categories}
        authors={ctx.authors}
        seo={ctx.seo}
        can={ctx.can}
        bodyMedia={ctx.bodyMedia}
        serviceTopics={ctx.serviceTopics}
        serving={ctx.serving}
        pipeline={ctx.pipeline}
        ownPostLocked={ctx.ownPostLocked}
        article={{
          id: a.id,
          slug: a.slug,
          title: a.title,
          excerpt: a.excerpt,
          body: a.body,
          primaryCategoryId: a.primaryCategoryId,
          authorId: a.authorId,
          featuredMediaId: a.featuredMediaId,
          coverImagePath: a.coverImagePath,
          coverUrl: ctx.coverUrl,
          schemaType: a.schemaType,
          isFeatured: a.isFeatured,
          status: a.status,
          publishedAt: a.publishedAt,
          updatedAt: a.updatedAt,
        }}
      />
    </div>
  )
}
