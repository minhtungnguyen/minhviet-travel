import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { PartnerRowControls } from '@/components/admin/partners/partner-row-controls'
import { TrashRowButton } from '@/components/admin/trash/trash-row-button'
import { TrashLink } from '@/components/admin/trash/trash-link'
import { deletePartnerAction } from '@/app/admin/doi-tac/actions'
import { PartnerLogo } from '@/components/partners/partner-logo'
import { CATEGORY_LABEL, PARTNER_CATEGORIES, rowToPartner } from '@/lib/partners/partners'
import { isMissingTable, listAdminPartners, type AdminPartner } from '@/app/admin/doi-tac/load'

export const metadata: Metadata = { title: 'Đối tác | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminPartnerList() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.partner.read')) return <AdminUnauthorized />
  const canManage = hasPermission(actor, 'cms.partner.manage')

  let partners: AdminPartner[] = []
  let setupMissing = false
  try {
    partners = await listAdminPartners()
  } catch (error) {
    if (!isMissingTable(error)) throw error
    setupMissing = true
  }
  const missingLogos = partners.filter((p) => !p.logoUrl).length

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Đối tác</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Logo hãng bay, khách sạn, du thuyền, nhà hàng, nhà xe… hiện ở Trang chủ (những đối tác bật “Trang chủ”) và trang Giới thiệu. Đối tác chưa có logo sẽ tạm hiện tên.
          </p>
          {missingLogos > 0 && <p className="mt-2 text-sm font-medium text-amber-700">{missingLogos} đối tác chưa có logo.</p>}
        </div>
        {canManage && !setupMissing && (
          <div className="flex flex-wrap items-center gap-2">
            <TrashLink kind="doi-tac" />
            <Link href="/admin/doi-tac/moi" className="inline-flex items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3.5 py-2 text-sm font-semibold text-white hover:opacity-90">
              <Plus className="size-4" /> Thêm đối tác
            </Link>
          </div>
        )}
      </div>

      {setupMissing && (
        <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
          Cơ sở dữ liệu chưa có bảng đối tác (migration 0028). Web đang dùng danh sách mặc định; mục này dùng được sau khi cài đặt bản cập nhật.
        </p>
      )}

      {PARTNER_CATEGORIES.map((category) => {
        const rows = partners.filter((p) => p.category === category)
        if (rows.length === 0) return null
        return (
          <section key={category} className="rounded-xl border border-border bg-card">
            <header className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="font-display text-base font-semibold text-foreground">
                {CATEGORY_LABEL[category]} <span className="font-normal text-muted-foreground">({rows.length})</span>
              </h2>
            </header>
            <ul className="divide-y divide-border">
              {rows.map((p, i) => (
                <li key={p.id} className={p.isActive ? 'flex flex-wrap items-center gap-4 px-4 py-2.5' : 'flex flex-wrap items-center gap-4 px-4 py-2.5 opacity-55'}>
                  <div className="w-40 shrink-0 rounded-lg bg-secondary/40">
                    <PartnerLogo
                      partner={rowToPartner({ id: p.id, name: p.name, category: p.category, logo_url: p.logoUrl, website_url: null, show_on_home: p.showOnHome, position: p.position })}
                      className="h-14"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/doi-tac/${p.id}`} className="font-semibold text-foreground hover:underline">
                      {p.name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {p.logoUrl ? 'Có logo' : 'Chưa có logo'}
                      {p.websiteUrl ? ` · ${p.websiteUrl}` : ''}
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-2">
                      <PartnerRowControls id={p.id} isActive={p.isActive} showOnHome={p.showOnHome} first={i === 0} last={i === rows.length - 1} />
                      <TrashRowButton kind="doi-tac" id={p.id} name={p.name} noun="đối tác" live={p.isActive} action={deletePartnerAction} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
