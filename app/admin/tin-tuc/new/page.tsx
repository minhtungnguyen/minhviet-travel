import type { Metadata } from 'next'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { NewsArticleForm } from '@/components/admin/news/news-article-form'
import { listNewsAuthors, loadNewsAdmin } from '@/app/admin/tin-tuc/load'

export const metadata: Metadata = { title: 'Viết bài mới | Minh Việt Travel Admin' }

export default async function NewNewsPage() {
  const ctx = await loadNewsAdmin()
  if (!ctx.can.create || !ctx.website) return <AdminUnauthorized />
  if (ctx.categories.length === 0) {
    return <p className="max-w-3xl rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">Chưa có chuyên mục nào. Tạo chuyên mục ở Tin tức → Chuyên mục trước.</p>
  }
  const authors = await listNewsAuthors(ctx.db)
  return (
    <div className="max-w-6xl space-y-4">
      <h1 className="font-display text-2xl font-bold text-foreground">Viết bài mới</h1>
      <NewsArticleForm websiteId={ctx.website.id} categories={ctx.categories} authors={authors} can={ctx.can} serviceTopics={ctx.serviceTopics} />
    </div>
  )
}
