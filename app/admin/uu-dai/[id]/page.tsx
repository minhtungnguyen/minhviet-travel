import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { DealForm } from '@/components/admin/deals/deal-form'
import { loadAdminDeal } from '@/app/admin/uu-dai/load'
import { PipelineCard } from '@/components/admin/pipeline/pipeline-card'
import { loadContentPipelineView } from '@/lib/pipelines/load-views'

export const metadata: Metadata = { title: 'Sửa ưu đãi | Minh Việt Travel Admin' }

export default async function EditDealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  let ctx: Awaited<ReturnType<typeof loadAdminDeal>>
  try {
    ctx = await loadAdminDeal(id)
  } catch {
    notFound()
  }
  if (!ctx.can.read || !ctx.website || !ctx.category) return <AdminUnauthorized />
  const a = ctx.article
  // The promotion was read through the session client, so its step history may be shown.
  const pipeline = await loadContentPipelineView(ctx.actor, a)
  return (
    <div className="max-w-6xl space-y-4">
      <h1 className="font-display text-2xl font-bold text-foreground">{a.title}</h1>
      <PipelineCard view={pipeline} className="max-w-3xl" />
      <DealForm
        websiteId={ctx.website.id}
        categoryId={ctx.category.id}
        article={{
          id: a.id,
          slug: a.slug,
          title: a.title,
          excerpt: a.excerpt,
          body: a.body,
          featuredMediaId: a.featuredMediaId,
          coverImagePath: a.coverImagePath,
          coverUrl: ctx.coverUrl,
          isFeatured: a.isFeatured,
          status: a.status,
          updatedAt: a.updatedAt,
        }}
        deal={ctx.deal}
        bodyMedia={ctx.bodyMedia}
        can={ctx.can}
      />
    </div>
  )
}
