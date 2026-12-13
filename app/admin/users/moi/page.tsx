import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { SupabaseStaffRepository } from '@/modules/access-control/infrastructure/staff.repository'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { InviteStaffForm } from '@/components/admin/staff/invite-staff-form'
import { buildRoleOptions } from '@/lib/admin/permission-catalog'

export const metadata: Metadata = { title: 'Mời nhân viên | Minh Việt Travel Admin' }

export default async function InviteStaffPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'user.manage')) return <AdminUnauthorized />

  const repo = new SupabaseStaffRepository(await getServerSupabaseClient())
  const [departments, positions, managers, roles] = await Promise.all([
    repo.listDepartments(),
    repo.listPositions(),
    repo.listManagerOptions(),
    repo.listRolesWithPermissions(),
  ])

  return (
    <div className="max-w-4xl space-y-6">
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Nhân viên
      </Link>
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Mời nhân viên</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Hệ thống tạo tài khoản và một link dùng một lần. Bạn gửi link cho nhân viên; họ tự đặt mật khẩu. Không ai phải gõ hay gửi
          mật khẩu qua tin nhắn.
        </p>
      </div>
      <InviteStaffForm
        departments={departments}
        positions={positions}
        managers={managers}
        roles={buildRoleOptions(roles, actor)}
        canAddPosition={hasPermission(actor, 'settings.organization.update')}
      />
    </div>
  )
}
