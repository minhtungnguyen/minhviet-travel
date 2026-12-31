import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { SeatRequests, type SeatRequestView } from '@/components/admin/suppliers/seat-requests'
import { loadGroupTourAdmin } from '@/app/admin/tour-ghep/load'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { reminderDue, type SeatRequest } from '@/lib/seat-requests/model'
import { SeatRequestStore } from '@/lib/seat-requests/store'
import { linkedGroup } from '@/lib/supplier-sheets/telegram-group'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'

export const metadata: Metadata = { title: 'Cần hỏi chỗ nhà cung cấp | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function SeatRequestsPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'supplier.read')) return <AdminUnauthorized />
  const { websiteId } = await loadGroupTourAdmin()
  const store = new SeatRequestStore(await getServerSupabaseClient())
  const today = todayInVietnam()
  const waiting = websiteId ? await store.waiting(websiteId, today) : null
  const ready = websiteId && waiting ? await Promise.all([store.answered(websiteId, today), store.askTours(websiteId, today), linkedGroup(websiteId).catch(() => null)]) : null
  const [answered, tours, group] = ready ?? [null, [], null]
  const names = await store.customerNames([...(waiting ?? []), ...(answered ?? [])].flatMap((r) => r.customers.map((c) => c.id)))
  const now = new Date()
  const view = (r: SeatRequest): SeatRequestView => ({
    ...r,
    late: r.status === 'WAITING' && reminderDue(r, now),
    expired: Boolean(r.validUntil && Date.parse(r.validUntil) <= now.getTime()),
    names: r.customers.flatMap((c) => names[c.id] ?? []),
  })
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link href="/admin/nha-cung-cap" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Nhà cung cấp
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold text-foreground">Cần hỏi chỗ nhà cung cấp</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Khách hỏi một ngày mà nhà cung cấp không cho xem số chỗ thì việc hiện ở đây. Chép tin nhắn gửi họ, có trả lời thì ghi kết quả, web đổi theo ngay.
        </p>
      </div>
      {!waiting ? (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Phần này chưa bật: cần chạy SQL 0084 trên database (chờ chủ dự án duyệt).</p>
      ) : (
        <SeatRequests waiting={waiting.map(view)} answered={(answered ?? []).map(view)} tours={tours} today={today} canCom={hasPermission(actor, 'group_tour.cost.update')} groupTitle={group?.title} />
      )}
    </div>
  )
}
