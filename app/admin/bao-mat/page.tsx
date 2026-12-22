import type { Metadata } from 'next'
import { TwoFactorPanel } from '@/components/auth/two-factor-panel'
import { readSignIn, resolveActor } from '@/shared/auth/session'
import { readRecoveryRecord } from '@/shared/auth/mfa-recovery-code'

export const metadata: Metadata = { title: 'Bảo mật tài khoản | Minh Việt Travel Admin' }

/** Every staff member's own account: no permission needed beyond being signed in. */
export default async function AdminSecurityPage({ searchParams }: { searchParams: Promise<{ 'khoi-phuc'?: string }> }) {
  await resolveActor()
  const [{ user, enrolled }, params] = await Promise.all([readSignIn(), searchParams])
  const recovery = readRecoveryRecord(user.app_metadata)

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Bảo mật tài khoản</h1>
        <p className="mt-1 text-sm text-muted-foreground">Đang đăng nhập bằng {user.email}</p>
      </div>
      {params['khoi-phuc'] === '1' && !enrolled && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
          Bạn vừa dùng mã khôi phục. Xác thực 2 lớp trên điện thoại cũ đã gỡ và mã khôi phục đó không dùng lại được. Hãy bật lại ngay trên điện thoại mới.
        </p>
      )}
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <h2 className="mb-5 font-display text-lg font-semibold">Xác thực 2 lớp</h2>
        <TwoFactorPanel enabled={enrolled} hasRecoveryCode={Boolean(recovery)} recoveryCreatedAt={recovery?.createdAt || null} />
      </section>
    </div>
  )
}
