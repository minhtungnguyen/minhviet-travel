import Link from 'next/link'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { ImageIcon, Plus, Search, Star } from 'lucide-react'
import { TrashRowButton } from '@/components/admin/trash/trash-row-button'
import { TrashLink } from '@/components/admin/trash/trash-link'
import { deleteNewsAction } from '@/app/admin/tin-tuc/actions'
import { NEWS_STATUS_STYLE } from '@/components/admin/news/news-status'
import type { NewsArticleRow, NewsCategory } from '@/app/admin/tin-tuc/load'
import type { ContentLifecycleStatus } from '@/modules/content/domain/types'
import type { ServiceTopic } from '@/modules/content/domain/service-topics'
import { cn } from '@/lib/utils'

const dateFmt = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Article list of Admin → Tin tức: status tabs, category + title filter, table. */
export function NewsArticleTable({
  header,
  rows,
  statusCounts,
  categories,
  status,
  categoryId,
  q,
  can,
  serviceTopics,
  topicId,
}: {
  header: React.ReactNode
  rows: NewsArticleRow[]
  statusCounts: Record<string, number>
  categories: NewsCategory[]
  status?: ContentLifecycleStatus
  categoryId?: string
  q?: string
  can: { create: boolean; publish: boolean; delete: boolean }
  /** null = migration 0047 not applied: no topic filter/column. */
  serviceTopics?: ServiceTopic[] | null
  topicId?: string
}) {
  const categoryName = new Map(categories.map((c) => [c.id, c.name]))
  const topicName = new Map((serviceTopics ?? []).map((t) => [t.id, t.name]))
  const total = Object.values(statusCounts).reduce((a, b) => a + b, 0)
  const now = new Date().getTime()

  const href = (next: { trangThai?: string; chuyenMuc?: string }) => {
    const sp = new URLSearchParams()
    const s = 'trangThai' in next ? next.trangThai : status
    const c = 'chuyenMuc' in next ? next.chuyenMuc : categoryId
    if (s) sp.set('trangThai', s)
    if (c) sp.set('chuyenMuc', c)
    if (topicId) sp.set('chuDe', topicId)
    if (q) sp.set('q', q)
    const qs = sp.toString()
    return `/admin/tin-tuc${qs ? `?${qs}` : ''}`
  }
  const statusTabs: { key?: ContentLifecycleStatus; label: string; count: number }[] = [
    { label: 'Tất cả', count: total },
    { key: 'DRAFT', label: 'Nháp', count: statusCounts.DRAFT ?? 0 },
    { key: 'IN_REVIEW', label: 'Chờ duyệt', count: statusCounts.IN_REVIEW ?? 0 },
    { key: 'PUBLISHED', label: 'Đã đăng', count: statusCounts.PUBLISHED ?? 0 },
    ...(['APPROVED', 'SCHEDULED', 'ARCHIVED'] as const).filter((k) => statusCounts[k]).map((k) => ({ key: k, label: NEWS_STATUS_STYLE[k].label, count: statusCounts[k] })),
  ]

  return (
    <div className="max-w-6xl space-y-6">
      {header}

      {(statusCounts.IN_REVIEW ?? 0) > 0 && can.publish && status !== 'IN_REVIEW' && (
        <Link href={href({ trangThai: 'IN_REVIEW' })} className="block rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 hover:bg-amber-100">
          Có <strong>{statusCounts.IN_REVIEW} bài đang chờ bạn duyệt</strong>. Bấm để xem.
        </Link>
      )}

      <section className="rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="flex flex-wrap gap-1.5">
            {statusTabs.map((t) => (
              <Link
                key={t.label}
                href={href({ trangThai: t.key })}
                className={cn(
                  'rounded-full px-3 py-1 text-sm font-medium',
                  status === t.key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground',
                )}
              >
                {t.label} <span className="opacity-70">{t.count}</span>
              </Link>
            ))}
          </div>
          <form className="ml-auto flex flex-wrap items-center gap-2" action="/admin/tin-tuc">
            {status && <input type="hidden" name="trangThai" value={status} />}
            <select name="chuyenMuc" defaultValue={categoryId ?? ''} className="h-9 rounded-lg border border-border bg-background px-2 text-sm">
              <option value="">Mọi chuyên mục</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.parentId ? `— ${c.name}` : c.name}
                </option>
              ))}
            </select>
            {serviceTopics && serviceTopics.length > 0 && (
              <select name="chuDe" defaultValue={topicId ?? ''} aria-label="Chủ đề dịch vụ" className="h-9 rounded-lg border border-border bg-background px-2 text-sm">
                <option value="">Mọi chủ đề dịch vụ</option>
                {serviceTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {t.status !== 'ACTIVE' ? ' (đang ẩn)' : ''}
                  </option>
                ))}
              </select>
            )}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <input name="q" defaultValue={q} placeholder="Tìm theo tiêu đề" className="h-9 w-48 rounded-lg border border-border bg-background pl-8 pr-2 text-sm" />
            </div>
            <button className="h-9 rounded-lg border border-border px-3 text-sm hover:bg-secondary">Lọc</button>
          </form>
          {can.delete && <TrashLink kind="tin-tuc" />}
          {can.create && (
            <Link href="/admin/tin-tuc/new" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
              <Plus className="size-4" /> Viết bài mới
            </Link>
          )}
        </div>

        {rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">{total === 0 ? 'Chưa có bài viết nào. Bấm “Viết bài mới” để bắt đầu.' : 'Không có bài nào khớp bộ lọc.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Bài viết</th>
                  <th className="hidden px-4 py-2.5 md:table-cell">{serviceTopics ? 'Chuyên mục / chủ đề' : 'Chuyên mục'}</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="hidden px-4 py-2.5 sm:table-cell">Ngày đăng</th>
                  <th className="hidden px-4 py-2.5 lg:table-cell">Sửa lần cuối</th>
                  {can.delete && (
                    <th className="px-2 py-2.5">
                      <span className="sr-only">Xóa</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => {
                  const upcoming = r.status === 'PUBLISHED' && r.publishedAt && Date.parse(r.publishedAt) > now
                  const style = NEWS_STATUS_STYLE[r.status]
                  return (
                    <tr key={r.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link href={`/admin/tin-tuc/${r.id}`} className="flex items-center gap-3">
                          <span className="hidden h-12 w-20 shrink-0 sm:grid place-items-center overflow-hidden rounded-md bg-muted">
                            {r.coverUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail
                              <img src={optimizedSrc(r.coverUrl, 256)} alt="" className="size-full object-cover" loading="lazy" />
                            ) : (
                              <ImageIcon className="size-4 text-muted-foreground" />
                            )}
                          </span>
                          <span className="min-w-0 min-w-[10rem]">
                            <span className="line-clamp-2 font-medium text-foreground hover:text-primary">{r.title}</span>
                            {r.isFeatured && (
                              <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-amber-700">
                                <Star className="size-3 fill-current" /> Nổi bật
                              </span>
                            )}
                          </span>
                        </Link>
                      </td>
                      <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">
                        {categoryName.get(r.categoryId) ?? ''}
                        {r.serviceTopicIds.length > 0 && (
                          <span className="mt-1 flex flex-wrap gap-1" aria-label="Chủ đề dịch vụ liên quan">
                            {r.serviceTopicIds.map((id) => (
                              <span key={id} className="rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[11px] text-sky-900">
                                {topicName.get(id) ?? '…'}
                              </span>
                            ))}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', upcoming ? 'bg-sky-100 text-sky-800' : style.cls)}>
                          {upcoming ? 'Hẹn đăng' : style.label}
                        </span>
                      </td>
                      <td className="hidden whitespace-nowrap px-4 py-3 text-muted-foreground sm:table-cell">{r.publishedAt ? dateFmt.format(new Date(r.publishedAt)) : ''}</td>
                      <td className="hidden whitespace-nowrap px-4 py-3 text-muted-foreground lg:table-cell">{dateFmt.format(new Date(r.updatedAt))}</td>
                      {can.delete && (
                        <td className="px-2 py-3 text-right">
                          <TrashRowButton kind="tin-tuc" id={r.id} name={r.title} noun="bài viết" live={r.status === 'PUBLISHED' && !upcoming} action={deleteNewsAction} />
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
    </div>
  )
}
