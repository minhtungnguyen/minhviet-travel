import type { Metadata } from 'next'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { DealForm } from '@/components/admin/deals/deal-form'
import { listMediaOptions, loadDealAdmin } from '@/app/admin/uu-dai/load'

export const metadata: Metadata = { title: 'Thêm ưu đãi | Minh Việt Travel Admin' }

export default async function NewDealPage() {
  const ctx = await loadDealAdmin()
  if (!ctx.can.create || !ctx.website || !ctx.category) return <AdminUnauthorized />
  const media = await listMediaOptions(ctx.db)
  return (
    <div className="max-w-6xl space-y-4">
      <h1 className="font-display text-2xl font-bold text-foreground">Thêm ưu đãi</h1>
      <DealForm websiteId={ctx.website.id} categoryId={ctx.category.id} media={media} can={ctx.can} />
    </div>
  )
}
