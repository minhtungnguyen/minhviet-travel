import type { Metadata } from 'next'
import { SiteChrome } from '@/components/site/site-chrome'
import { AuthPanel } from '@/components/site/auth-panel'
import { getBusinessAccountContent } from '@/lib/business-account/get-business-account'
import { ResetPasswordForm } from '@/components/site/reset-password-form'

export const metadata: Metadata = {
  title: 'Đặt lại mật khẩu | Minh Việt Travel',
  description: 'Đặt mật khẩu mới cho tài khoản Minh Việt Travel.',
  robots: { index: false, follow: false },
}

export default async function ResetPasswordPage() {
  const { staffLogin, page } = await getBusinessAccountContent()
  return (
    <SiteChrome>
      <AuthPanel
        title="Đặt lại mật khẩu"
        subtitle="Nhập mật khẩu mới cho tài khoản của bạn."
        panelText={staffLogin.panelText}
        image={page.image}
        footer={null}
      >
        <ResetPasswordForm />
      </AuthPanel>
    </SiteChrome>
  )
}
