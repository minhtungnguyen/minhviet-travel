import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { DealForm } from '@/components/admin/deals/deal-form'
import { listMediaOptions, loadAdminDeal } from '@/app/admin/uu-dai/load'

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
  const media = await listMediaOptions(ctx.db)
  const a = ctx.article
  return (
    <div className="max-w-6xl space-y-4">
      <h1 className="font-display text-2xl font-bold text-foreground">{a.title}</h1>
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
          isFeatured: a.isFeatured,
          status: a.status,
          updatedAt: a.updatedAt,
        }}
        deal={ctx.deal}
        media={media}
        can={ctx.can}
      />
    </div>
  )
}
