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

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ 'lan-dau'?: string }>
}) {
  const firstTime = (await searchParams)['lan-dau'] === '1'
  const { staffLogin, page } = await getBusinessAccountContent()
  return (
    <SiteChrome>
      <AuthPanel
        title={firstTime ? 'Đặt mật khẩu lần đầu' : 'Đặt lại mật khẩu'}
        subtitle={
          firstTime
            ? 'Chào mừng bạn đến Minh Việt Travel. Tự đặt mật khẩu riêng; không ai khác biết mật khẩu này.'
            : 'Nhập mật khẩu mới cho tài khoản của bạn.'
        }
        panelText={staffLogin.panelText}
        image={page.image}
        footer={null}
      >
        <ResetPasswordForm />
      </AuthPanel>
    </SiteChrome>
  )
}
