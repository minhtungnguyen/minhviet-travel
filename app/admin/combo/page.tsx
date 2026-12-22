import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink, Plus } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { loadComboAdmin } from '@/app/admin/combo/load'
import { COMBO_STATUS } from '@/components/admin/scheduled-combos/labels'
import { bookableDepartures, comboHref, comboPriceFrom, dayLabel, vnd } from '@/lib/scheduled-combos/derive'
import { todayInVietnam } from '@/lib/group-tours/derive'

export const metadata: Metadata = { title: 'Combo du lịch | Minh Việt Travel Admin' }

export default async function AdminCombosPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'combo.read')) return <AdminUnauthorized />
  const { service, websiteId, ready } = await loadComboAdmin()
  const combos = ready && websiteId ? await service.list(actor, websiteId) : []
  const today = todayInVietnam()

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Combo du lịch có lịch và giá</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Mỗi điểm khởi hành là một combo riêng. Mở combo để nối Google Sheet của nhà cung cấp hoặc tải file Excel, xem thay đổi và duyệt giá.
          </p>
        </div>
        {ready && hasPermission(actor, 'combo.manage') && (
          <Link href="/admin/combo/new" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-deep">
            <Plus className="size-4" /> Thêm combo
          </Link>
        )}
      </div>

      {!ready && <p className="rounded-lg bg-warning/15 px-4 py-3 text-sm">Cơ sở dữ liệu chưa có bảng combo (migration 0057). Màn hình này dùng được sau khi chạy file SQL.</p>}

      {ready && (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-secondary/50 text-left text-xs text-muted-foreground">
              <tr>
                {['Combo', 'Ngày đang bán', 'Chưa có giá', 'Giá người lớn từ', 'Trạng thái', ''].map((h, i) => (
                  <th key={i} className="px-4 py-2.5 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {combos.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Chưa có combo nào.</td>
                </tr>
              )}
              {combos.map((combo) => {
                const open = bookableDepartures(combo, today)
                const from = comboPriceFrom(combo, today)
                return (
                  <tr key={combo.id} className="border-t border-border">
                    <td className="px-4 py-3">
                      <Link href={`/admin/combo/${combo.id}`} className="font-medium text-foreground hover:text-primary">{combo.name}</Link>
                      <p className="text-xs text-muted-foreground">{[combo.departureCity && `Từ ${combo.departureCity}`, combo.destination].filter(Boolean).join(' · ')}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{open.length ? `${open.length} chuyến, gần nhất ${dayLabel(open[0].departureDate)}` : 'Chưa có lịch'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{open.filter((d) => !Object.keys(d.prices).length).length || 'Không'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{from ? vnd(from.amount) : 'Liên hệ'}</td>
                    <td className="px-4 py-3">
                      <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${COMBO_STATUS[combo.status].className}`}>{COMBO_STATUS[combo.status].label}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {combo.status === 'PUBLISHED' && (
                        <a href={comboHref(combo.slug)} target="_blank" rel="noopener noreferrer" aria-label="Xem trên web" className="inline-flex text-muted-foreground hover:text-primary">
                          <ExternalLink className="size-4" />
                        </a>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">Chữ cố định trên trang Combo du lịch sửa ở Nội dung trang → Combo du lịch có lịch và giá.</p>
    </div>
  )
}
