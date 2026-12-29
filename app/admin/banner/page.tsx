import type { Metadata } from 'next'
import { optimizedSrc } from '@/lib/media/optimized-image'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { BannerRowActions } from '@/components/admin/banner/banner-row-actions'
import { TrashRowButton } from '@/components/admin/trash/trash-row-button'
import { TrashLink } from '@/components/admin/trash/trash-link'
import { deleteBannerAction } from '@/app/admin/banner/actions'
import { PLACEMENT_INFO, PROMO_PLACEMENTS, bannerStatus, clickRate } from '@/lib/promo/promo-banners'
import { isMissingTable, listAdminBanners, type AdminBanner } from '@/app/admin/banner/load'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Banner quảng cáo | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

const STATUS_STYLE = {
  live: 'bg-emerald-100 text-emerald-800',
  scheduled: 'bg-sky-100 text-sky-800',
  ended: 'bg-secondary text-muted-foreground',
  off: 'bg-secondary text-muted-foreground',
} as const

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }) : null
const fmtNumber = (n: number) => n.toLocaleString('vi-VN')

export default async function AdminBannerList() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.banner.read')) return <AdminUnauthorized />
  const canManage = hasPermission(actor, 'cms.banner.manage')

  let banners: AdminBanner[] = []
  let setupMissing = false
  try {
    banners = await listAdminBanners()
  } catch (error) {
    if (!isMissingTable(error)) throw error
    setupMissing = true
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Banner quảng cáo</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Đặt banner tự thiết kế, banner Du lịch Hải Phòng hoặc của đối tác vào các vị trí có sẵn trên web. Vị trí chưa có banner sẽ không hiện gì. Nhiều banner cùng vị trí sẽ tự chạy luân phiên.
          </p>
        </div>
        {canManage && !setupMissing && (
          <div className="flex flex-wrap items-center gap-2">
            <TrashLink kind="banner" />
            <Link href="/admin/banner/moi" className="inline-flex items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3.5 py-2 text-sm font-semibold text-white hover:opacity-90">
              <Plus className="size-4" /> Thêm banner
            </Link>
          </div>
        )}
      </div>

      {setupMissing && (
        <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
          Cơ sở dữ liệu chưa có bảng banner (migration 0026). Mục này sẽ dùng được sau khi cài đặt bản cập nhật.
        </p>
      )}

      {PROMO_PLACEMENTS.map((placement) => {
        const info = PLACEMENT_INFO[placement]
        const rows = banners.filter((b) => b.placement === placement)
        return (
          <section key={placement} className="rounded-xl border border-border bg-card">
            <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border px-4 py-3">
              <h2 className="font-display text-base font-semibold text-foreground">{info.label}</h2>
              <p className="text-xs text-muted-foreground">
                {info.where} · ảnh {info.desktopSize}
              </p>
            </header>
            {rows.length === 0 ? (
              <p className="px-4 py-4 text-sm text-muted-foreground">Chưa có banner. Vị trí này đang ẩn trên web.</p>
            ) : (
              <ul className="divide-y divide-border">
                {rows.map((b) => {
                  const status = bannerStatus(b)
                  const from = fmtDate(b.startsAt)
                  const to = fmtDate(b.endsAt)
                  return (
                    <li key={b.id} className="flex flex-wrap items-center gap-4 px-4 py-3">
                      {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
                      <img src={optimizedSrc(b.imageDesktop, 256)} alt="" className="h-14 w-32 shrink-0 rounded-md bg-secondary object-cover" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/admin/banner/${b.id}`} className="font-semibold text-foreground hover:underline">
                            {b.name}
                          </Link>
                          <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', STATUS_STYLE[status.key])}>{status.label}</span>
                          {b.isSponsored && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">Tài trợ</span>}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {from || to ? `${from ?? '…'} → ${to ?? 'không hạn'}` : 'Chạy không hạn'} · thứ tự {b.position} · {b.linkUrl}
                        </p>
                      </div>
                      <dl className="grid grid-cols-3 gap-4 text-right text-xs">
                        <div>
                          <dt className="text-muted-foreground">Lượt xem</dt>
                          <dd className="font-semibold tabular-nums text-foreground">{fmtNumber(b.viewCount)}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Lượt nhấp</dt>
                          <dd className="font-semibold tabular-nums text-foreground">{fmtNumber(b.clickCount)}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Tỉ lệ nhấp</dt>
                          <dd className="font-semibold tabular-nums text-foreground">{clickRate(b.viewCount, b.clickCount)}</dd>
                        </div>
                      </dl>
                      {canManage && (
                        <div className="flex items-center gap-2">
                          <BannerRowActions id={b.id} isActive={b.isActive} />
                          <TrashRowButton kind="banner" id={b.id} name={b.name} noun="banner" live={status.key === 'live'} action={deleteBannerAction} />
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
