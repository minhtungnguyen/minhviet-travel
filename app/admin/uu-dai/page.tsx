import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink, Plus } from 'lucide-react'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { DealLandingForm } from '@/components/admin/deals/deal-landing-form'
import { CreateDealCategoryButton } from '@/components/admin/deals/create-deal-category-button'
import { TrashRowButton } from '@/components/admin/trash/trash-row-button'
import { TrashLink } from '@/components/admin/trash/trash-link'
import { deleteDealAction } from '@/app/admin/uu-dai/actions'
import { listAdminDeals, loadDealAdmin } from '@/app/admin/uu-dai/load'
import { DEALS_BASE_PATH, DEFAULT_DEAL_LANDING, dealGroup, partnerSegment } from '@/lib/deals/deal-config'
import { partnerKind } from '@/lib/deals/partner-kind'
import { dealState, formatDealDate } from '@/lib/deals/deal-status'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Ưu đãi | Minh Việt Travel Admin' }

const STATUS = {
  DRAFT: { label: 'Nháp', cls: 'bg-slate-100 text-slate-700' },
  IN_REVIEW: { label: 'Chờ duyệt', cls: 'bg-amber-100 text-amber-800' },
  APPROVED: { label: 'Đã duyệt', cls: 'bg-sky-100 text-sky-800' },
  SCHEDULED: { label: 'Hẹn giờ', cls: 'bg-sky-100 text-sky-800' },
  PUBLISHED: { label: 'Đang hiển thị', cls: 'bg-emerald-100 text-emerald-800' },
  ARCHIVED: { label: 'Lưu trữ', cls: 'bg-slate-100 text-slate-500' },
} as const

const STATE = { active: 'Đang chạy', upcoming: 'Sắp mở', ended: 'Đã kết thúc' } as const

/**
 * Admin → Ưu đãi. Each promotion is a Content Hub article in the "Ưu đãi"
 * category, so it shares the review/publish workflow, audit log and
 * revision history of Tin tức. Page texts + Zalo link sit at the bottom.
 */
export default async function AdminDealsPage() {
  const ctx = await loadDealAdmin()
  if (!ctx.can.read) return <AdminUnauthorized />

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Ưu đãi</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Mỗi ưu đãi là một bài viết có nhãn, hạn chót và điều kiện, thuộc một trong hai khối: “Ưu đãi tour Minh Việt” hoặc “Ưu đãi từ đối tác”. Hết hạn chót, ưu đãi tự rời khối đang chạy.
        </p>
      </div>
      <a href={DEALS_BASE_PATH} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        Xem trang Ưu đãi <ExternalLink className="size-3.5" />
      </a>
    </div>
  )

  if (!ctx.schemaReady) {
    return (
      <div className="max-w-3xl space-y-6">
        {header}
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Database chưa có phần Ưu đãi (migration 0023 và seed 0015). Trang Ưu đãi trên website đang hiện nội dung mẫu. Liên hệ kỹ thuật để chạy migration.
        </p>
      </div>
    )
  }

  if (!ctx.website || !ctx.category) {
    return (
      <div className="max-w-3xl space-y-6">
        {header}
        <div className="rounded-xl border border-border bg-card p-5 text-sm">
          <p className="mb-4">Chưa có chuyên mục “Ưu đãi” để chứa các bài ưu đãi.</p>
          {ctx.website && ctx.can.taxonomy ? <CreateDealCategoryButton websiteId={ctx.website.id} /> : <p className="text-muted-foreground">Cần quyền quản lý chuyên mục để tạo.</p>}
        </div>
      </div>
    )
  }

  const deals = await listAdminDeals(ctx.db, ctx.category.id)
  const now = new Date()

  return (
    <div className="max-w-6xl space-y-8">
      {header}

      <section className="rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
          <h2 className="mr-auto font-display text-base font-semibold">Danh sách ưu đãi ({deals.length})</h2>
          {ctx.can.delete && <TrashLink kind="uu-dai" />}
          {ctx.can.create && (
            <Link href="/admin/uu-dai/new" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
              <Plus className="size-4" /> Thêm ưu đãi
            </Link>
          )}
        </div>
        {deals.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">Chưa có ưu đãi nào. Bấm “Thêm ưu đãi” để tạo chương trình đầu tiên.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Ưu đãi</th>
                  <th className="px-4 py-2.5">Nhóm</th>
                  <th className="px-4 py-2.5">Hạn chót</th>
                  <th className="px-4 py-2.5">Tình trạng</th>
                  <th className="px-4 py-2.5">Bài viết</th>
                  {ctx.can.delete && (
                    <th className="px-2 py-2.5">
                      <span className="sr-only">Xóa</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {deals.map((d) => {
                  const state = d.deal ? dealState(d.deal, now) : null
                  return (
                    <tr key={d.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link href={`/admin/uu-dai/${d.id}`} className="font-medium text-foreground hover:text-primary">
                          {d.title}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                          {d.deal && <span className="font-semibold text-red-600">{d.deal.badge}</span>}
                          {d.isFeatured && <span>· Nổi bật</span>}
                          {d.deal?.isSample && <span className="text-amber-700">· Nội dung mẫu</span>}
                          {!d.deal && <span className="text-red-600">Thiếu thông tin ưu đãi</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {d.deal?.partner ? (
                          <>
                            {partnerKind(d.deal.partner) === 'nha-cung-cap' ? (
                              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700">Nhà cung cấp: {d.deal.partner.name}</span>
                            ) : (
                              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">Đối tác: {d.deal.partner.name}</span>
                            )}
                            <span className="mt-0.5 block text-xs">{partnerSegment(d.deal.partner.segment).label}</span>
                          </>
                        ) : d.deal ? (
                          <>
                            <span className="rounded-full bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-700">Tour Minh Việt</span>
                            <span className="mt-0.5 block text-xs">{dealGroup(d.deal.group).label}</span>
                          </>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{d.deal ? formatDealDate(d.deal.endsAt) : ''}</td>
                      <td className="px-4 py-3">
                        {state && (
                          <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', state === 'active' ? 'bg-red-50 text-red-700' : state === 'upcoming' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-500')}>
                            {STATE[state]}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', STATUS[d.status].cls)}>{STATUS[d.status].label}</span>
                      </td>
                      {ctx.can.delete && (
                        <td className="px-2 py-3 text-right">
                          <TrashRowButton kind="uu-dai" id={d.id} name={d.title} noun="ưu đãi" live={d.status === 'PUBLISHED'} action={deleteDealAction} />
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">Cài đặt trang Ưu đãi</h2>
        <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Tiêu đề, ảnh đầu trang, tiêu đề hai khối ưu đãi và nhóm Zalo mà các nút “Vào nhóm Zalo” dẫn tới.</p>
        <DealLandingForm categoryId={ctx.category.id} landing={ctx.category.landing ?? DEFAULT_DEAL_LANDING} canWrite={ctx.can.taxonomy} />
      </section>
    </div>
  )
}
