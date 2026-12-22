'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { KeyRound, Lock, LockOpen, ShieldOff, UserX } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { changeStaffStatusAction, createPasswordLinkAction, resetTwoFactorAction } from '@/app/admin/users/actions'
import { OneTimeLinkCard } from '@/components/admin/staff/one-time-link-card'
import { STAFF_STATUS } from '@/lib/admin/staff-labels'
import type { AccountStatus } from '@/modules/access-control/domain/types'

type Pending = 'lock' | 'terminate' | 'reset-2fa' | null

function when(value: string | null) {
  if (!value) return 'Chưa đăng nhập lần nào'
  return new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'medium', timeStyle: 'short' })
}

export function StaffAccountCard({
  userProfileId,
  displayName,
  status,
  lastLoginAt,
  createdAt,
  isSelf,
  canManage,
  twoFactorOn,
  canResetTwoFactor,
}: {
  userProfileId: string
  displayName: string
  status: AccountStatus
  lastLoginAt: string | null
  createdAt: string
  isSelf: boolean
  canManage: boolean
  twoFactorOn: boolean
  canResetTwoFactor: boolean
}) {
  const router = useRouter()
  const [confirm, setConfirm] = useState<Pending>(null)
  const [reason, setReason] = useState('')
  const [link, setLink] = useState<string | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const locked = status === 'SUSPENDED' || status === 'DISABLED' || status === 'TERMINATED'

  function run(action: 'lock' | 'unlock' | 'terminate') {
    setMessage(null)
    startTransition(async () => {
      const result = await changeStaffStatusAction(userProfileId, action, reason || null)
      if (!result.ok) {
        setMessage({ ok: false, text: result.message })
        return
      }
      setConfirm(null)
      setReason('')
      setMessage({ ok: true, text: result.warning ?? 'Đã cập nhật. Có hiệu lực ngay.' })
      router.refresh()
    })
  }

  function resetTwoFactor() {
    setMessage(null)
    startTransition(async () => {
      const result = await resetTwoFactorAction(userProfileId, reason)
      if (!result.ok) {
        setMessage({ ok: false, text: result.message })
        return
      }
      setConfirm(null)
      setReason('')
      setMessage({ ok: true, text: `Đã gỡ xác thực 2 lớp của ${displayName}. Nhắc người này đăng nhập và quét mã QR mới.` })
      router.refresh()
    })
  }

  function makeLink() {
    setMessage(null)
    startTransition(async () => {
      const result = await createPasswordLinkAction(userProfileId)
      if (!result.ok) setMessage({ ok: false, text: result.message })
      else setLink(result.link)
    })
  }

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <h2 className="font-display text-base font-semibold">Tài khoản</h2>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Trạng thái</dt>
          <dd className="text-right font-medium">{STAFF_STATUS[status].label}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Đăng nhập gần nhất</dt>
          <dd className="text-right">{when(lastLoginAt)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Xác thực 2 lớp</dt>
          <dd className={`text-right font-medium ${twoFactorOn ? 'text-emerald-700' : 'text-amber-700'}`}>{twoFactorOn ? 'Đã bật' : 'Chưa bật'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Tạo tài khoản</dt>
          <dd className="text-right">{when(createdAt)}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">{STAFF_STATUS[status].hint}</p>

      {isSelf ? (
        <p className="rounded-lg bg-secondary/60 px-3 py-2 text-sm text-muted-foreground">
          Bạn không tự khóa hay tạo link cho chính mình được. Đổi mật khẩu của bạn ở trang Quên mật khẩu.{' '}
          <Link href="/admin/bao-mat" className="font-semibold text-primary hover:underline">
            Xác thực 2 lớp của bạn
          </Link>
        </p>
      ) : !canManage ? (
        <p className="rounded-lg bg-secondary/60 px-3 py-2 text-sm text-muted-foreground">
          Người này có quyền cao hơn bạn. Chỉ SUPER_ADMIN mới khóa, mở khóa hoặc tạo link cho họ.
        </p>
      ) : (
        <div className="space-y-2 border-t border-border pt-4">
          {!locked && (
            <MVButton size="sm" variant="secondary" className="w-full" loading={isPending && !confirm} onClick={makeLink}>
              <KeyRound /> {status === 'INVITED' && !lastLoginAt ? 'Tạo lại link mời' : 'Tạo link đặt lại mật khẩu'}
            </MVButton>
          )}
          {locked ? (
            <MVButton size="sm" variant="outline" className="w-full" loading={isPending} onClick={() => run('unlock')}>
              <LockOpen /> {status === 'TERMINATED' ? 'Cho làm lại (vai trò cần gán lại)' : 'Mở khóa'}
            </MVButton>
          ) : (
            <>
              <MVButton size="sm" variant="outline" className="w-full" onClick={() => setConfirm('lock')}>
                <Lock /> Tạm khóa
              </MVButton>
              <MVButton size="sm" variant="danger" className="w-full" onClick={() => setConfirm('terminate')}>
                <UserX /> Cho nghỉ việc
              </MVButton>
            </>
          )}

          {twoFactorOn && canResetTwoFactor && (
            <MVButton size="sm" variant="outline" className="w-full" onClick={() => setConfirm('reset-2fa')}>
              <ShieldOff /> Đặt lại xác thực 2 lớp
            </MVButton>
          )}

          {confirm && (
            <div className="space-y-2 rounded-lg border border-border bg-secondary/30 p-3">
              <p className="text-sm">
                {confirm === 'reset-2fa'
                  ? `Chỉ làm khi ${displayName} mất điện thoại và bạn đã gọi xác nhận đúng người. Người này sẽ đăng nhập bằng mật khẩu rồi quét mã QR mới.`
                  : confirm === 'lock'
                  ? `Khóa ${displayName}: thoát khỏi Admin ngay, không đăng nhập được cho đến khi mở khóa. Vai trò giữ nguyên.`
                  : `Cho ${displayName} nghỉ việc: khóa đăng nhập ngay và gỡ toàn bộ vai trò. Bài viết, dữ liệu đã tạo vẫn giữ.`}
              </p>
              <input
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
                placeholder="Lý do ngắn (không ghi số điện thoại, CCCD…)"
                value={reason}
                maxLength={300}
                onChange={(e) => setReason(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <button type="button" className="px-3 text-sm text-muted-foreground" onClick={() => setConfirm(null)}>
                  Hủy
                </button>
                <MVButton size="sm" variant="danger" loading={isPending} disabled={reason.trim().length < 3} onClick={() => (confirm === 'reset-2fa' ? resetTwoFactor() : run(confirm))}>
                  Xác nhận
                </MVButton>
              </div>
            </div>
          )}
        </div>
      )}

      {message && <p className={`text-sm ${message.ok ? 'text-emerald-700' : 'text-destructive'}`}>{message.text}</p>}
      {link && <OneTimeLinkCard link={link} title="Link mới đã sẵn sàng" personName={displayName} />}
    </section>
  )
}
