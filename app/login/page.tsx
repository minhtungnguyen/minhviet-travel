import type { Metadata } from 'next'
import Link from 'next/link'
import { SiteChrome } from '@/components/site/site-chrome'
import { AuthPanel } from '@/components/site/auth-panel'
import { LoginForm } from '@/components/site/login-form'
import { getBusinessAccountContent } from '@/lib/business-account/get-business-account'
import { BUSINESS_ACCOUNT_PATH } from '@/lib/business-account/business-account-content'

export const metadata: Metadata = {
  title: 'Đăng nhập nội bộ | Minh Việt Travel',
  description: 'Đăng nhập dành cho nhân viên Minh Việt Travel.',
  robots: { index: false, follow: false },
}

const BANNERS = {
  expired: { type: 'error' as const, message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.' },
  link_expired: { type: 'error' as const, message: 'Link đã hết hạn hoặc đã được dùng. Nếu bạn là nhân viên mới, hãy nhờ người quản lý bấm "Tạo lại link mời" và gửi link mới.' },
  reset_success: { type: 'success' as const, message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập.' },
}

/**
 * Staff sign-in (always lands in /admin). Brief mục 18: there is no
 * customer portal yet, so customers are pointed to the business-account
 * request page instead of a "Đăng ký ngay" that created nothing.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; expired?: string; error?: string; reset?: string }>
}) {
  const [params, content] = await Promise.all([searchParams, getBusinessAccountContent()])
  const { staffLogin } = content
  const banner = params.expired
    ? BANNERS.expired
    : params.error === 'link_expired'
      ? BANNERS.link_expired
      : params.reset === 'success'
        ? BANNERS.reset_success
        : undefined

  return (
    <SiteChrome>
      <AuthPanel
        title={staffLogin.title}
        subtitle={staffLogin.subtitle}
        panelText={staffLogin.panelText}
        image={content.page.image}
        footer={
          <>
            {staffLogin.customerPrompt}{' '}
            <Link href={BUSINESS_ACCOUNT_PATH} className="font-semibold text-primary hover:underline">
              {staffLogin.customerLinkLabel}
            </Link>
          </>
        }
      >
        <LoginForm next={params.next} banner={banner} />
      </AuthPanel>
    </SiteChrome>
  )
}
