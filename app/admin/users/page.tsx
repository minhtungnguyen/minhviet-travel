import Link from 'next/link'
import type { Metadata } from 'next'
import { Search, UserPlus } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { SupabaseStaffRepository } from '@/modules/access-control/infrastructure/staff.repository'
import { lookupAuthEmails } from '@/modules/access-control/infrastructure/auth-email-lookup'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { StaffListView } from '@/components/admin/staff/staff-list-view'
import { STAFF_FILTERS, type StaffFilter } from '@/lib/admin/staff-labels'

export const metadata: Metadata = { title: 'Nhân viên | Minh Việt Travel Admin' }

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ loc?: string; q?: string }>
}) {
  const params = await searchParams
  const actor = await resolveActor()
  if (!hasPermission(actor, 'user.manage')) return <AdminUnauthorized />

  const repo = new SupabaseStaffRepository(await getServerSupabaseClient())
  const [staff, departments, positions] = await Promise.all([repo.listStaff(), repo.listDepartments(), repo.listPositions()])
  const emails = await lookupAuthEmails(staff.map((s) => s.id))

  const filter: StaffFilter = STAFF_FILTERS.some((f) => f.key === params.loc) ? (params.loc as StaffFilter) : 'tat-ca'
  const q = (params.q ?? '').trim().toLowerCase().slice(0, 80)

  const rows = staff.map((s) => ({ ...s, email: emails.get(s.id) ?? '' }))
  const counts = Object.fromEntries(
    STAFF_FILTERS.map((f) => [f.key, f.statuses ? rows.filter((r) => f.statuses!.includes(r.accountStatus)).length : rows.length]),
  ) as Record<StaffFilter, number>
  const statuses = STAFF_FILTERS.find((f) => f.key === filter)!.statuses
  const visible = rows.filter(
    (r) =>
      (!statuses || statuses.includes(r.accountStatus)) &&
      (!q || r.displayName.toLowerCase().includes(q) || r.email.toLowerCase().includes(q)),
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Nhân viên</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Tạo tài khoản, gán phòng ban và vai trò, khóa ngay khi cần. Mật khẩu do nhân viên tự đặt qua link dùng một lần, không
            ai khác nhìn thấy.
          </p>
        </div>
        <Link
          href="/admin/users/moi"
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-deep"
        >
          <UserPlus className="size-4" /> Mời nhân viên
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-2" aria-label="Lọc theo trạng thái">
          {STAFF_FILTERS.map((f) => (
            <Link
              key={f.key}
              href={`/admin/users?loc=${f.key}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${
                f.key === filter ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-secondary/60'
              }`}
            >
              {f.label} <span className="opacity-70">({counts[f.key]})</span>
            </Link>
          ))}
        </nav>
        <form action="/admin/users" className="relative">
          <input type="hidden" name="loc" value={filter} />
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Tìm tên hoặc email"
            className="h-10 w-64 rounded-lg border border-border bg-background pl-9 pr-3 text-sm"
          />
        </form>
      </div>

      <StaffListView rows={visible} departments={departments} positions={positions} selfId={actor.userId} />
    </div>
  )
}
