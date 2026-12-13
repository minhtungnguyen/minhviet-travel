'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { AlertCircle } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { inviteStaffAction } from '@/app/admin/users/actions'
import type { Department, ManagerOption, Position } from '@/modules/access-control/infrastructure/staff.repository'
import { EmployeeFields, type EmployeeValue } from '@/components/admin/staff/employee-fields'
import { RolePicker, type RoleOption } from '@/components/admin/staff/role-picker'
import { OneTimeLinkCard } from '@/components/admin/staff/one-time-link-card'

const field = 'h-11 w-full rounded-lg border border-border bg-background px-3 text-sm'
const EMPTY: EmployeeValue = { departmentId: null, positionId: null, managerUserId: null, employeeCode: null, hireDate: null }

export function InviteStaffForm({
  departments,
  positions,
  managers,
  roles,
  canAddPosition,
}: {
  departments: Department[]
  positions: Position[]
  managers: ManagerOption[]
  roles: RoleOption[]
  canAddPosition: boolean
}) {
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [employee, setEmployee] = useState<EmployeeValue>(EMPTY)
  const [roleIds, setRoleIds] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ userId: string; link: string; name: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  function toggleRole(id: string) {
    setRoleIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await inviteStaffAction({ email, displayName, ...employee, roleIds: [...roleIds] })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setDone({ userId: result.userId, link: result.link, name: displayName })
    })
  }

  if (done) {
    return (
      <div className="space-y-4">
        <OneTimeLinkCard link={done.link} title="Đã tạo tài khoản" personName={done.name} />
        <div className="flex flex-wrap gap-3">
          <Link href={`/admin/users/${done.userId}`} className="inline-flex h-11 items-center rounded-lg border border-border px-4 text-sm font-semibold hover:bg-secondary/60">
            Xem hồ sơ {done.name}
          </Link>
          <button
            type="button"
            onClick={() => {
              setDone(null)
              setDisplayName('')
              setEmail('')
              setEmployee(EMPTY)
              setRoleIds(new Set())
            }}
            className="inline-flex h-11 items-center rounded-lg px-4 text-sm font-semibold text-primary hover:underline"
          >
            Mời thêm người khác
          </button>
        </div>
      </div>
    )
  }

  const selectedRoles = roles.filter((r) => roleIds.has(r.id))
  const publishes = [...new Set(selectedRoles.flatMap((r) => r.publishes))]

  return (
    <form onSubmit={submit} className="space-y-6">
      {error && (
        <p className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">1. Thông tin đăng nhập</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Họ tên</span>
            <input className={field} required value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={120} placeholder="Nguyễn Văn A" />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Email công việc</span>
            <input className={field} required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ten@congty.com" />
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">2. Phòng ban & quản lý</h2>
        <EmployeeFields
          value={employee}
          onChange={setEmployee}
          departments={departments}
          positions={positions}
          managers={managers}
          canAddPosition={canAddPosition}
        />
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div>
          <h2 className="font-display text-base font-semibold">3. Vai trò</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Chọn ít nhất có thể; thêm sau lúc nào cũng được. Không chọn vai trò nào thì người này đăng nhập được nhưng không làm được gì.
          </p>
        </div>
        <RolePicker roles={roles} selected={roleIds} onToggle={toggleRole} disabled={isPending} />
        {publishes.length > 0 && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
            Lưu ý: với vai trò đã chọn, người này <strong>tự xuất bản lên web</strong> được: {publishes.join(', ')}.
          </p>
        )}
      </section>

      <div className="flex justify-end">
        <MVButton type="submit" loading={isPending}>
          Tạo tài khoản và lấy link mời
        </MVButton>
      </div>
    </form>
  )
}
