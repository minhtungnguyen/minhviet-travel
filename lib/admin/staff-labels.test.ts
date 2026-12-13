import { describe, expect, it } from 'vitest'
import { historyDetail } from '@/lib/admin/staff-labels'
import { buildStaffLink, normalizeStaffEmail } from '@/lib/admin/staff-links'

describe('historyDetail', () => {
  const names = new Map([['SALES', 'Nhân viên kinh doanh'], ['MARKETING', 'Marketing']])
  it('reads old role rows and hides the target uuid', () => {
    expect(historyDetail('role=SALES target_user=0000-1111', names)).toBe('Vai trò: Nhân viên kinh doanh')
  })
  it('reads status changes, removed roles and the typed reason', () => {
    expect(historyDetail('status=ACTIVE->TERMINATED; roles_removed=SALES,MARKETING; ly_do=nghỉ việc', names)).toBe(
      'Đang làm việc → Đã nghỉ việc · Gỡ: Nhân viên kinh doanh, Marketing · Lý do: nghỉ việc',
    )
  })
  it('names changed profile fields', () => {
    expect(historyDetail('fields=departmentId,managerId', names)).toBe('Đổi: phòng ban, quản lý')
  })
})

describe('staff links', () => {
  it('builds a first-time invite link to /auth/confirm', () => {
    const url = new URL(buildStaffLink('https://minhviettravel.com/', 'abc123', 'invite'))
    expect(url.pathname).toBe('/auth/confirm')
    expect(url.searchParams.get('token_hash')).toBe('abc123')
    expect(url.searchParams.get('type')).toBe('invite')
    expect(url.searchParams.get('next')).toBe('/reset-password?lan-dau=1')
  })
  it('recovery link goes to plain reset page unless first time', () => {
    expect(new URL(buildStaffLink('https://x.vn', 't', 'recovery')).searchParams.get('next')).toBe('/reset-password')
    expect(new URL(buildStaffLink('https://x.vn', 't', 'recovery', true)).searchParams.get('next')).toBe('/reset-password?lan-dau=1')
  })
  it('normalizes emails and rejects lists or junk', () => {
    expect(normalizeStaffEmail('  Ten@CongTy.VN ')).toBe('ten@congty.vn')
    expect(normalizeStaffEmail('a@b.com, c@d.com')).toBeNull()
    expect(normalizeStaffEmail('khong-phai-email')).toBeNull()
  })
})
