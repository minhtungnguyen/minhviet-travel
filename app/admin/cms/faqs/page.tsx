import type { Metadata } from 'next'
import Link from 'next/link'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { FaqPanel, type AdminFaqGroup } from '@/components/admin/faq-panel'
import { FAQ_PAGES, MAIN_SITE_WEBSITE_ID, faqCategoryPrefix, isFaqPageKey, type FaqPageKey } from '@/lib/faq/faq-pages'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Hỏi đáp | Minh Việt Travel Admin' }

export default async function AdminFaqsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const params = await searchParams
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.faq.update') && !hasPermission(actor, 'cms.page.read')) {
    return <AdminUnauthorized />
  }

  const pageKey: FaqPageKey = params.page && isFaqPageKey(params.page) ? params.page : 've-may-bay'
  const page = FAQ_PAGES[pageKey]
  const supabase = await getServerSupabaseClient()

  const { data: categories, error } = await supabase
    .from('faq_categories')
    .select('id, name, slug, position, status')
    .eq('website_id', MAIN_SITE_WEBSITE_ID)
    .like('slug', `${faqCategoryPrefix(pageKey)}%`)
    .neq('status', 'ARCHIVED')
    .order('position')

  const categoryIds = (categories ?? []).map((c) => c.id)
  const { data: faqs } = categoryIds.length
    ? await supabase
        .from('faqs')
        .select('id, faq_category_id, question, answer, position, status')
        .in('faq_category_id', categoryIds)
        .neq('status', 'ARCHIVED')
        .order('position')
    : { data: [] }

  const groups: AdminFaqGroup[] = (categories ?? []).map((category) => ({
    id: category.id,
    title: category.name,
    status: category.status,
    items: (faqs ?? [])
      .filter((faq) => faq.faq_category_id === category.id)
      .map((faq) => ({ id: faq.id, question: faq.question, answer: faq.answer, status: faq.status })),
  }))

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Hỏi đáp</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Câu hỏi thường gặp hiển thị trên trang và gửi cho Google (FAQPage). Thay đổi lên website trong vòng vài phút. Khi trang
          chưa có Hỏi đáp trong CMS, website dùng nội dung mặc định có sẵn.
        </p>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Chọn trang">
        {(Object.keys(FAQ_PAGES) as FaqPageKey[]).map((key) => (
          <Link
            key={key}
            href={`/admin/cms/faqs?page=${key}`}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-sm font-medium',
              key === pageKey ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground',
            )}
          >
            {FAQ_PAGES[key].label}
          </Link>
        ))}
      </nav>

      {error ? (
        <p className="rounded-lg bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
          Không đọc được dữ liệu Hỏi đáp: {error.message}
        </p>
      ) : (
        <FaqPanel
          pageKey={pageKey}
          pageLabel={page.label}
          pagePath={page.path}
          groups={groups}
          canWrite={hasPermission(actor, 'cms.faq.update')}
        />
      )}
    </div>
  )
}
