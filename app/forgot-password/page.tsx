import type { Metadata } from 'next'
import Link from 'next/link'
import { SiteChrome } from '@/components/site/site-chrome'
import { AuthPanel } from '@/components/site/auth-panel'
import { getBusinessAccountContent } from '@/lib/business-account/get-business-account'
import { ForgotPasswordForm } from '@/components/site/forgot-password-form'

export const metadata: Metadata = {
  title: 'Quên mật khẩu | Minh Việt Travel',
  description: 'Đặt lại mật khẩu tài khoản nội bộ Minh Việt Travel.',
  robots: { index: false, follow: false },
}

export default async function ForgotPasswordPage() {
  const { staffLogin, page } = await getBusinessAccountContent()
  return (
    <SiteChrome>
      <AuthPanel
        title="Quên mật khẩu"
        panelText={staffLogin.panelText}
        image={page.image}
        subtitle="Nhập email đã đăng ký, chúng tôi sẽ gửi đường dẫn đặt lại mật khẩu."
        footer={
          <>
            Đã nhớ mật khẩu?{' '}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Quay lại đăng nhập
            </Link>
          </>
        }
      >
        <ForgotPasswordForm />
      </AuthPanel>
    </SiteChrome>
  )
}
