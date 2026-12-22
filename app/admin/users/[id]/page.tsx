import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { SupabaseStaffRepository } from '@/modules/access-control/infrastructure/staff.repository'
import { lookupAuthEmails } from '@/modules/access-control/infrastructure/auth-email-lookup'
import { isTwoFactorOn } from '@/modules/access-control/infrastructure/two-factor-admin'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { StaffAccountCard } from '@/components/admin/staff/staff-account-card'
import { StaffProfileForm } from '@/components/admin/staff/staff-profile-form'
import { StaffRolesPanel } from '@/components/admin/staff/staff-roles-panel'
import { StaffAccessView } from '@/components/admin/staff/staff-access-view'
import { StaffHistoryView } from '@/components/admin/staff/staff-history-view'
import { buildRoleOptions, canManagePerson, describeAccess } from '@/lib/admin/permission-catalog'
import { STAFF_STATUS } from '@/lib/admin/staff-labels'

export const metadata: Metadata = { title: 'Hồ sơ nhân viên | Minh Việt Travel Admin' }

const TABS = [
  { key: 'ho-so', label: 'Hồ sơ & tài khoản' },
  { key: 'vai-tro', label: 'Vai trò' },
  { key: 'quyen', label: 'Được làm gì' },
  { key: 'lich-su', label: 'Lịch sử' },
] as const
type TabKey = (typeof TABS)[number]['key']

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function AdminUserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const [{ id }, { tab: tabParam }] = await Promise.all([params, searchParams])
  const actor = await resolveActor()
  if (!hasPermission(actor, 'user.manage')) return <AdminUnauthorized />

  const tab: TabKey = TABS.some((t) => t.key === tabParam) ? (tabParam as TabKey) : 'ho-so'
  const repo = new SupabaseStaffRepository(await getServerSupabaseClient())
  const staff = UUID.test(id) ? await repo.findStaff(id) : null
  if (!staff) {
    return (
      <div className="space-y-4">
        <Link href="/admin/users" className="text-sm text-primary hover:underline">
          ← Nhân viên
        </Link>
        <p className="text-muted-foreground">Không tìm thấy nhân viên này.</p>
      </div>
    )
  }

  const [email, roles, effectiveKeys] = await Promise.all([
    lookupAuthEmails([id]).then((m) => m.get(id) ?? ''),
    repo.listRolesWithPermissions(),
    repo.effectivePermissionKeys(id),
  ])
  const isSelf = id === actor.userId
  const canManage = !isSelf && canManagePerson({ roles: staff.roleKeys, permissionKeys: effectiveKeys }, actor)
  const status = STAFF_STATUS[staff.accountStatus]

  let body: React.ReactNode = null
  if (tab === 'ho-so') {
    const [employee, departments, positions, managers, twoFactorOn] = await Promise.all([
      repo.findEmployee(id),
      repo.listDepartments(),
      repo.listPositions(),
      repo.listManagerOptions(),
      isTwoFactorOn(id),
    ])
    const managerUserId = employee?.managerId ? managers.find((m) => m.employeeId === employee.managerId)?.userProfileId ?? null : null
    body = (
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <StaffProfileForm
          userProfileId={id}
          initial={{
            departmentId: employee?.departmentId ?? null,
            positionId: employee?.positionId ?? null,
            managerUserId,
            employeeCode: employee?.employeeCode ?? null,
            hireDate: employee?.hireDate ?? null,
          }}
          departments={departments}
          positions={positions}
          managers={managers}
          canAddPosition={hasPermission(actor, 'settings.organization.update')}
        />
        <StaffAccountCard
          userProfileId={id}
          displayName={staff.displayName}
          status={staff.accountStatus}
          lastLoginAt={staff.lastLoginAt}
          createdAt={staff.createdAt}
          isSelf={isSelf}
          canManage={canManage}
          twoFactorOn={twoFactorOn}
          canResetTwoFactor={canManage && actor.roles.includes('SUPER_ADMIN')}
        />
      </div>
    )
  } else if (tab === 'vai-tro') {
    const options = buildRoleOptions(roles, actor)
    const held = new Set(staff.roleKeys)
    body = (
      <StaffRolesPanel
        userProfileId={id}
        held={options.filter((r) => held.has(r.key))}
        available={options.filter((r) => !held.has(r.key))}
        isSelf={isSelf}
        locked={staff.accountStatus === 'TERMINATED'}
      />
    )
  } else if (tab === 'quyen') {
    const catalog = await repo.listPermissionKeys()
    body = <StaffAccessView groups={describeAccess(catalog, effectiveKeys)} roleNames={staff.roleNames} status={staff.accountStatus} />
  } else {
    if (!hasPermission(actor, 'audit.read')) {
      body = <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">Bạn cần quyền &quot;Xem nhật ký hệ thống&quot; để xem lịch sử.</p>
    } else {
      const history = await repo.listHistory(id, 100)
      const names = await repo.displayNames(history.map((h) => h.actorUserId ?? ''))
      body = (
        <StaffHistoryView
          items={history.map((h) => ({ ...h, actorName: h.actorUserId ? names.get(h.actorUserId) ?? 'Không rõ' : 'Hệ thống' }))}
          roleNames={new Map(roles.map((r) => [r.key, r.name]))}
        />
      )
    }
  }

  return (
    <div className="max-w-6xl space-y-6">
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Nhân viên
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            {staff.displayName}
            {isSelf && <span className="ml-2 align-middle text-sm font-medium text-muted-foreground">(bạn)</span>}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{email || 'Không có email'}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${status.tone}`}>{status.label}</span>
      </div>

      <nav className="flex gap-1 overflow-x-auto border-b border-border" aria-label="Mục hồ sơ">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/users/${id}?tab=${t.key}`}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold ${
              t.key === tab ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {body}
    </div>
  )
}
