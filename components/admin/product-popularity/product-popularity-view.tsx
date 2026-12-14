import Link from 'next/link'
import { ExternalLink, Eye, Flame, Info, TicketCheck } from 'lucide-react'
import { PopularityBadge } from '@/components/product-tags/popularity-badge'
import { RefreshTagsButton } from '@/components/admin/product-popularity/refresh-button'
import { PRODUCT_TYPE_LABEL, PRODUCT_TYPES, productTagKey, type ProductOption } from '@/lib/product-tags/product-ref'
import type { PopularitySnapshot } from '@/lib/product-tags/run'
import { cn } from '@/lib/utils'

const when = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })

function Rule({ icon: Icon, tone, title, text }: { icon: typeof Eye; tone: string; title: string; text: string }) {
  return (
    <div className="flex gap-3 rounded-xl border border-border bg-white p-4">
      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full text-white', tone)}>
        <Icon className="size-4" />
      </span>
      <div>
        <p className="text-sm font-bold text-foreground">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>
      </div>
    </div>
  )
}

export function ProductPopularityView({
  snapshot,
  options,
  lastRun,
  canRefresh,
}: {
  snapshot: PopularitySnapshot | null
  options: ProductOption[]
  lastRun: string | null
  canRefresh: boolean
}) {
  const names = new Map(options.map((o) => [productTagKey(o.type, o.key), o]))
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Sản phẩm được quan tâm</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Số liệu thật của web, dùng để gắn nhãn trên thẻ sản phẩm. Mỗi khách chỉ được tính 1 lần cho 1 sản phẩm mỗi ngày; không tính nhân viên đang đăng nhập, bot và form spam. Nhãn không làm thay đổi thứ tự sản phẩm.
          </p>
        </div>
        {canRefresh && snapshot && <RefreshTagsButton />}
      </div>

      {!snapshot ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
          Chưa đọc được số liệu. Cần chạy file SQL migration 0070 và policies 0050 trên database trước.
        </div>
      ) : (
        <>
          <section className="rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-foreground">Quy tắc đang dùng</h2>
              <p className="text-xs text-muted-foreground">
                {snapshot.config.enabled ? 'Đang bật' : 'Đang tắt (web không hiện nhãn)'} · Lần tính gần nhất: {lastRun ? when.format(new Date(lastRun)) : 'chưa có nhãn nào'} · Tự tính lại lúc 01:30 mỗi đêm
              </p>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <Rule icon={TicketCheck} tone="bg-[#BA873D]" title={snapshot.config.labels.most_booked} text={`Từ ${snapshot.config.booked.min} đơn chốt trong ${snapshot.config.booked.days} ngày (mỗi SĐT tính 1 lần).`} />
              <Rule icon={Flame} tone="bg-[#E8590C]" title={snapshot.config.labels.most_interest} text={`Từ ${snapshot.config.interest.min} khách khác nhau bấm liên hệ, gửi form hoặc bấm Đặt vé trong ${snapshot.config.interest.days} ngày.`} />
              <Rule icon={Eye} tone="bg-mv-journey-blue" title={snapshot.config.labels.most_viewed} text={`Từ ${snapshot.config.views.min} lượt xem trong ${snapshot.config.views.days} ngày.`} />
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              Mỗi nhóm sản phẩm gắn tối đa {snapshot.config.topN} sản phẩm cho mỗi nhãn, mỗi sản phẩm chỉ 1 nhãn (ưu tiên Đặt nhiều, rồi Quan tâm, rồi Xem nhiều). Đổi ngưỡng và chữ trên nhãn tại{' '}
              <Link href="/admin/settings" className="font-semibold text-mv-journey-blue hover:underline">
                Cài đặt → Nhãn sản phẩm
              </Link>
              .
            </p>
          </section>

          {PRODUCT_TYPES.map((type) => {
            const rows = snapshot.metrics
              .filter((m) => m.type === type)
              .sort((a, b) => b.booked - a.booked || b.interest - a.interest || b.views - a.views)
            const tagOf = new Map(snapshot.tags.filter((t) => t.type === type).map((t) => [t.key, t]))
            return (
              <section key={type} className="rounded-xl border border-border bg-card p-5">
                <h2 className="font-display text-lg font-bold text-foreground">{PRODUCT_TYPE_LABEL[type]}</h2>
                {rows.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">Chưa có lượt xem hay liên hệ nào trong kỳ.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[40rem] text-sm">
                      <thead>
                        <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="py-2 pr-3 font-semibold">Sản phẩm</th>
                          <th className="py-2 pr-3 text-right font-semibold">Lượt xem</th>
                          <th className="py-2 pr-3 text-right font-semibold">Khách quan tâm</th>
                          {type !== 'park' && <th className="py-2 pr-3 text-right font-semibold">Đơn chốt</th>}
                          <th className="py-2 font-semibold">Nhãn</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((m) => {
                          const o = names.get(productTagKey(m.type, m.key))
                          const t = tagOf.get(m.key)
                          return (
                            <tr key={m.key} className="border-b border-border/60 last:border-0">
                              <td className="py-2.5 pr-3">
                                <span className="font-medium text-foreground">{o?.name ?? m.key}</span>
                                {o?.path && (
                                  <a href={o.path} target="_blank" rel="noopener" className="ml-1.5 inline-flex text-mv-journey-blue" aria-label="Mở trang">
                                    <ExternalLink className="size-3.5" />
                                  </a>
                                )}
                                {!o && <span className="ml-1.5 text-xs text-muted-foreground">(không còn trên web)</span>}
                              </td>
                              <td className="py-2.5 pr-3 text-right tabular-nums">{m.views}</td>
                              <td className="py-2.5 pr-3 text-right tabular-nums">{m.interest}</td>
                              {type !== 'park' && <td className="py-2.5 pr-3 text-right tabular-nums">{m.booked}</td>}
                              <td className="py-2.5">{t ? <PopularityBadge tag={{ tag: t.tag, label: t.label }} /> : <span className="text-xs text-muted-foreground">Chưa đủ ngưỡng</span>}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )
          })}
        </>
      )}
    </div>
  )
}
