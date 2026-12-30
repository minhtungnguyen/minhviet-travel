import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { loadGroupTourAdmin } from '@/app/admin/tour-ghep/load'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { vietnamToday } from '@/lib/ai-import/job-model'
import { SupplierSheetsOverview } from '@/components/admin/suppliers/supplier-sheets-overview'
import { SheetReview } from '@/components/admin/suppliers/sheet-review'
import { reviewCosts, reviewTour } from '@/lib/supplier-sheets/review'
import { followedProgram } from '@/lib/supplier-sheets/seats'
import { runningOut } from '@/lib/supplier-sheets/reminders'
import { PriceSheetStore } from '@/lib/supplier-sheets/store'
import { GROUP_PERMISSION, linkedGroup } from '@/lib/supplier-sheets/telegram-group'

export const metadata: Metadata = { title: 'Nhắc lịch nhà cung cấp | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function SupplierSchedulePage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'group_tour.cost.read')) return <AdminUnauthorized />
  const { websiteId } = await loadGroupTourAdmin()
  const store = new PriceSheetStore(await getServerSupabaseClient())
  const sheets = websiteId ? await store.list({ websiteId }) : null
  const [tours, names, group] = websiteId && sheets ? await Promise.all([store.webTours(websiteId), store.supplierNames(websiteId), linkedGroup(websiteId)]) : [[], {} as Record<string, string>, null]
  // null = SQL 0073 has not run.
  const linked = websiteId && sheets ? await store.linkedTours({ websiteId }) : null
  const reviews = (linked ?? []).flatMap((t) => {
    const sheet = sheets?.find((s) => s.id === t.link.priceSheetId)
    if (!sheet) return []
    const program = followedProgram(t.link, sheet.programs ?? [])
    const review = { ...reviewTour(t, program, t.kept, vietnamToday()), costs: reviewCosts(t, program, vietnamToday()) }
    return review.rows.length || review.costs.length || review.doubt ? [{ id: t.id, name: t.name, supplierId: sheet.supplierId, supplierName: names[sheet.supplierId] ?? '', programName: t.link.programName, checkedAt: sheet.checkedAt, ...review }] : []
  })
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link href="/admin/nha-cung-cap" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Nhà cung cấp
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold text-foreground">Nhắc lịch nhà cung cấp</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          7 giờ sáng mỗi ngày hệ thống đọc bảng tổng hợp của từng nhà cung cấp, so với hôm trước và báo vào nhóm Telegram. Ngày mới và giá mới được soạn sẵn bên dưới, chỉ lên web khi có người duyệt.
        </p>
      </div>
      {!sheets ? (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Phần này chưa bật: cần chạy SQL 0071 trên database (chờ chủ dự án duyệt).</p>
      ) : (
        <>
        {linked && <SheetReview tours={reviews} linkedCount={linked.length} canApprove={[GROUP_PERMISSION, 'group_tour.manage', 'group_tour.publish'].every((p) => hasPermission(actor, p))} />}
        <SupplierSheetsOverview
          groupTitle={group?.title}
          canEdit={hasPermission(actor, GROUP_PERMISSION)}
          items={runningOut(tours, sheets, names, vietnamToday())}
          sheets={sheets.map(({ programs, ...s }) => ({ ...s, supplierName: names[s.supplierId] ?? '', programCount: programs?.length }))}
        />
        </>
      )}
    </div>
  )
}
