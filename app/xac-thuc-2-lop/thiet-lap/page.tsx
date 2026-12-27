import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SiteChrome } from '@/components/site/site-chrome'
import { AuthPanel } from '@/components/site/auth-panel'
import { TwoFactorPanel } from '@/components/auth/two-factor-panel'
import { getBusinessAccountContent } from '@/lib/business-account/get-business-account'
import { readSignIn } from '@/shared/auth/session'
import { TWO_FACTOR_PATH, TWO_FACTOR_SETUP_PATH } from '@/shared/auth/mfa'
import { readRecoveryRecord } from '@/shared/auth/mfa-recovery-code'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Bật xác thực 2 lớp | Minh Việt Travel',
  robots: { index: false, follow: false },
}

/**
 * Set-up outside /admin, for people who may not enter /admin before they
 * turn two-factor on (the default, see getMfaMode). Never redirects away once
 * two-factor is on: the recovery code is still on screen at that moment.
 */
export default async function TwoFactorSetupPage() {
  const signIn = await readSignIn().catch(() => null)
  if (!signIn) redirect('/login')
  if (signIn.needsCode) redirect(`${TWO_FACTOR_PATH}?next=${TWO_FACTOR_SETUP_PATH}`)

  const recovery = readRecoveryRecord(signIn.user.app_metadata)
  const { staffLogin, page } = await getBusinessAccountContent()
  return (
    <SiteChrome>
      <AuthPanel
        title="Bật xác thực 2 lớp"
        subtitle="Tài khoản quản trị và trưởng phòng cần thêm mã trên điện thoại trước khi vào trang Admin. Chỉ làm một lần, khoảng 2 phút."
        panelText={staffLogin.panelText}
        image={page.image}
        footer={null}
      >
        <TwoFactorPanel enabled={signIn.enrolled} hasRecoveryCode={Boolean(recovery)} recoveryCreatedAt={recovery?.createdAt || null} doneHref="/admin" />
      </AuthPanel>
    </SiteChrome>
  )
}
