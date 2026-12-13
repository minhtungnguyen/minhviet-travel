import type { Metadata } from 'next'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { NewsAdminHeader } from '@/components/admin/news/news-tabs'
import { NewsArticleTable } from '@/components/admin/news/news-article-table'
import { listNewsArticles, loadNewsAdmin, NEWS_STATUSES } from '@/app/admin/tin-tuc/load'
import type { ContentLifecycleStatus } from '@/modules/content/domain/types'

export const metadata: Metadata = { title: 'Tin tức | Minh Việt Travel Admin' }

type SearchParams = Promise<{ chuyenMuc?: string; trangThai?: string; q?: string; chuDe?: string }>

/**
 * Admin → Tin tức: every Content Hub article except promotions, filterable
 * by category and workflow status. Writing happens in /admin/tin-tuc/[id].
 */
export default async function AdminNewsPage({ searchParams }: { searchParams: SearchParams }) {
  const ctx = await loadNewsAdmin()
  if (!ctx.can.read) return <AdminUnauthorized />
  const params = await searchParams
  const status = NEWS_STATUSES.includes(params.trangThai as ContentLifecycleStatus) ? (params.trangThai as ContentLifecycleStatus) : undefined
  const categoryId = ctx.categories.some((c) => c.id === params.chuyenMuc) ? params.chuyenMuc : undefined
  const q = params.q?.slice(0, 100)
  const topicId = ctx.serviceTopics?.some((t) => t.id === params.chuDe) ? params.chuDe : undefined

  const header = <NewsAdminHeader active="articles" showCategories={ctx.can.taxonomy || ctx.can.read} />

  if (!ctx.schemaReady || !ctx.website) {
    return (
      <div className="max-w-3xl space-y-6">
        {header}
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Database chưa có bảng Tin tức (migration 0020 và policies 0008). Liên hệ kỹ thuật để chạy migration.
        </p>
      </div>
    )
  }

  const { rows, statusCounts } = await listNewsArticles(ctx, { categoryId, status, q, topicId })
  return (
    <NewsArticleTable
      header={header}
      rows={rows}
      statusCounts={statusCounts}
      categories={ctx.categories}
      status={status}
      categoryId={categoryId}
      q={q}
      can={ctx.can}
      serviceTopics={ctx.serviceTopics}
      topicId={topicId}
    />
  )
}
