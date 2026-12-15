import type { Metadata } from 'next'
import { KeyRound } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { AuthPanel } from '@/components/site/auth-panel'
import { getBusinessAccountContent } from '@/lib/business-account/get-business-account'
import { ConfirmLinkButton } from '@/components/site/confirm-link-button'
import { confirmStaffLink } from './actions'

export const metadata: Metadata = {
  title: 'Kích hoạt tài khoản | Minh Việt Travel',
  description: 'Xác nhận link để tự đặt mật khẩu tài khoản Minh Việt Travel.',
  robots: { index: false, follow: false },
}

/**
 * Landing page of the one-time links from Admin → Nhân viên. Opening it
 * changes nothing: the token is used only by the button (server action),
 * so link previews in Zalo/Gmail cannot spend it.
 */
export default async function ConfirmStaffLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string; next?: string }>
}) {
  const [params, content] = await Promise.all([searchParams, getBusinessAccountContent()])
  const firstTime = params.type === 'invite' || (params.next ?? '').includes('lan-dau=1')
  const valid = Boolean(params.token_hash) && (params.type === 'invite' || params.type === 'recovery')

  return (
    <SiteChrome>
      <AuthPanel
        title={firstTime ? 'Kích hoạt tài khoản' : 'Đặt lại mật khẩu'}
        subtitle={
          firstTime
            ? 'Bấm nút bên dưới để tự đặt mật khẩu cho lần đăng nhập đầu tiên.'
            : 'Bấm nút bên dưới để đặt mật khẩu mới cho tài khoản của bạn.'
        }
        panelText={content.staffLogin.panelText}
        image={content.page.image}
        footer={null}
      >
        {valid ? (
          <form action={confirmStaffLink} className="space-y-4">
            <input type="hidden" name="token_hash" value={params.token_hash} />
            <input type="hidden" name="type" value={params.type} />
            <input type="hidden" name="next" value={params.next ?? ''} />
            <p className="flex items-start gap-2 rounded-lg bg-secondary/60 px-3.5 py-3 text-sm leading-relaxed text-foreground/80">
              <KeyRound className="mt-0.5 size-4 shrink-0 text-primary" />
              Bạn không cần nhập mật khẩu cũ. Sau khi bấm, bạn sẽ tự chọn mật khẩu riêng; không ai khác biết mật khẩu này.
            </p>
            <ConfirmLinkButton label={firstTime ? 'Bắt đầu đặt mật khẩu' : 'Đặt mật khẩu mới'} />
          </form>
        ) : (
          <p className="rounded-lg bg-destructive/10 px-3.5 py-3 text-sm leading-relaxed text-destructive">
            Link không đầy đủ. Hãy mở lại đúng link được gửi, hoặc nhờ người quản lý tạo link mới.
          </p>
        )}
      </AuthPanel>
    </SiteChrome>
  )
}
