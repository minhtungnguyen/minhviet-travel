import type { AccountStatus } from '@/modules/access-control/domain/types'

export const STAFF_STATUS: Record<AccountStatus, { label: string; tone: string; hint: string }> = {
  INVITED: { label: 'Chờ nhận lời mời', tone: 'bg-amber-100 text-amber-800', hint: 'Đã tạo tài khoản, người này chưa tự đặt mật khẩu.' },
  ACTIVE: { label: 'Đang làm việc', tone: 'bg-emerald-100 text-emerald-800', hint: 'Đăng nhập và làm việc theo vai trò được gán.' },
  SUSPENDED: { label: 'Tạm khóa', tone: 'bg-orange-100 text-orange-800', hint: 'Không đăng nhập được. Mở khóa lại bất cứ lúc nào.' },
  DISABLED: { label: 'Vô hiệu hóa', tone: 'bg-slate-200 text-slate-700', hint: 'Không đăng nhập được.' },
  TERMINATED: { label: 'Đã nghỉ việc', tone: 'bg-rose-100 text-rose-800', hint: 'Không đăng nhập được, đã gỡ hết vai trò.' },
}

export type StaffFilter = 'tat-ca' | 'dang-lam' | 'cho-moi' | 'da-khoa' | 'nghi-viec'

export const STAFF_FILTERS: { key: StaffFilter; label: string; statuses: AccountStatus[] | null }[] = [
  { key: 'tat-ca', label: 'Tất cả', statuses: null },
  { key: 'dang-lam', label: 'Đang làm việc', statuses: ['ACTIVE'] },
  { key: 'cho-moi', label: 'Chờ nhận lời mời', statuses: ['INVITED'] },
  { key: 'da-khoa', label: 'Tạm khóa', statuses: ['SUSPENDED', 'DISABLED'] },
  { key: 'nghi-viec', label: 'Đã nghỉ việc', statuses: ['TERMINATED'] },
]

const HISTORY_LABELS: Record<string, string> = {
  'staff.invited': 'Tạo tài khoản và gửi lời mời',
  'staff.invite_accepted': 'Nhận lời mời, đăng nhập lần đầu',
  'staff.password_link_created': 'Tạo link đặt lại mật khẩu',
  'staff.locked': 'Tạm khóa tài khoản',
  'staff.unlocked': 'Mở khóa tài khoản',
  'staff.terminated': 'Cho nghỉ việc, thu hồi toàn bộ quyền',
  'staff.profile_updated': 'Sửa phòng ban / chức vụ / quản lý',
  'role.assigned': 'Gán vai trò',
  'role.revoked': 'Gỡ vai trò',
  'website_access.granted': 'Cấp quyền website',
  'website_access.revoked': 'Thu hồi quyền website',
  'user_profile.admin_updated': 'Sửa hồ sơ (quản trị)',
  'user_profile.updated': 'Sửa hồ sơ',
  'user_membership.updated': 'Sửa hồ sơ nhân viên',
  'auth.login.succeeded': 'Đăng nhập',
  'auth.logout': 'Đăng xuất',
  'auth.password.updated': 'Tự đổi mật khẩu',
  'auth.mfa.verified': 'Nhập đúng mã xác thực 2 lớp',
  'auth.mfa.enabled': 'Bật xác thực 2 lớp',
  'auth.mfa.disabled': 'Tắt xác thực 2 lớp',
  'auth.mfa.recovery_code_created': 'Tạo mã khôi phục mới',
  'auth.mfa.recovery_code_used': 'Dùng mã khôi phục, gỡ xác thực 2 lớp',
  'staff.two_factor_reset': 'Đặt lại xác thực 2 lớp',
}

export function historyLabel(action: string): string {
  return HISTORY_LABELS[action] ?? action
}

/**
 * Turns the machine `reason` of an audit row into a short readable line,
 * keeping only known fields (role keys, status change, typed reason).
 * Ids are dropped so the screen shows names, not uuids.
 */
export function historyDetail(reason: string | null, roleNames: Map<string, string>): string {
  if (!reason) return ''
  const parts: string[] = []
  const cleaned = reason.replace(/\s*target_user=\S+/g, '')
  for (const piece of cleaned.split(';').map((p) => p.trim())) {
    const [k, ...rest] = piece.split('=')
    const v = rest.join('=')
    if (k === 'role' || k === 'roles' || k === 'roles_removed') {
      const names = v.split(',').filter((x) => x && x !== '-').map((key) => roleNames.get(key) ?? key)
      if (names.length) parts.push((k === 'roles_removed' ? 'Gỡ: ' : 'Vai trò: ') + names.join(', '))
    } else if (k === 'status') {
      const [from, to] = v.split('->') as [AccountStatus, AccountStatus]
      parts.push(`${STAFF_STATUS[from]?.label ?? from} → ${STAFF_STATUS[to]?.label ?? to}`)
    } else if (k === 'ly_do') {
      parts.push(`Lý do: ${v}`)
    } else if (k === 'fields') {
      const map: Record<string, string> = { departmentId: 'phòng ban', positionId: 'chức vụ', managerId: 'quản lý', employeeCode: 'mã NV', hireDate: 'ngày vào làm' }
      const f = v.split(',').filter((x) => x && x !== '-').map((x) => map[x] ?? x)
      if (f.length) parts.push(`Đổi: ${f.join(', ')}`)
    } else if (k === 'auth_block' && v === 'failed') {
      parts.push('Chưa chặn được phiên cũ')
    }
  }
  return parts.join(' · ')
}
