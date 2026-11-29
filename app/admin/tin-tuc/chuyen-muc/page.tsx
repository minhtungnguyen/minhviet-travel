import type { Metadata } from 'next'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { NewsAdminHeader } from '@/components/admin/news/news-tabs'
import { NewsCategoryManager } from '@/components/admin/news/news-category-manager'
import { loadNewsAdmin } from '@/app/admin/tin-tuc/load'

export const metadata: Metadata = { title: 'Chuyên mục tin tức | Minh Việt Travel Admin' }

export default async function NewsCategoriesPage() {
  const ctx = await loadNewsAdmin()
  if (!ctx.can.read) return <AdminUnauthorized />
  return (
    <div className="max-w-6xl space-y-6">
      <NewsAdminHeader active="categories" showCategories />
      {!ctx.website ? null : (
        <>
          {!ctx.can.taxonomy && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Tài khoản của bạn chỉ xem được chuyên mục (cần quyền content.taxonomy.manage để sửa).</p>}
          <NewsCategoryManager websiteId={ctx.website.id} categories={ctx.categories} canWrite={ctx.can.taxonomy} />
        </>
      )}
    </div>
  )
}
