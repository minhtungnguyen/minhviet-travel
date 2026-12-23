import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SiteChrome } from '@/components/site/site-chrome'
import { AuthPanel } from '@/components/site/auth-panel'
import { TwoFactorLoginForm } from '@/components/auth/two-factor-login-form'
import { getBusinessAccountContent } from '@/lib/business-account/get-business-account'
import { readSignIn } from '@/shared/auth/session'
import { TWO_FACTOR_SETUP_PATH, afterRecoveryPath } from '@/shared/auth/mfa'
import { loadActor } from '@/shared/auth/load-actor'
import { mustTurnOnTwoFactor } from '@/shared/auth/two-factor-policy'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { safeRedirectPath } from '@/shared/http/safe-redirect'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Xác thực 2 lớp | Minh Việt Travel',
  robots: { index: false, follow: false },
}

/** Second step of sign-in: the password was right, now the 6-digit code. */
export default async function TwoFactorPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeRedirectPath((await searchParams).next, '/admin')
  const signIn = await readSignIn().catch(() => null)
  if (!signIn) redirect(`/login?next=${encodeURIComponent(next)}`)

  if (!signIn.needsCode) {
    const supabase = await getServerSupabaseClient()
    const actor = await loadActor(supabase, signIn.user.id).catch(() => null)
    if (!actor) redirect('/login')
    if (signIn.enrolled) redirect(next)
    if (!next.startsWith('/reset-password') && (await mustTurnOnTwoFactor(supabase, actor))) redirect(TWO_FACTOR_SETUP_PATH)
    // Also reached when this page re-renders right after a recovery code was
    // used, so it must lead to the same place as the action.
    redirect(afterRecoveryPath(next))
  }

  const { staffLogin, page } = await getBusinessAccountContent()
  return (
    <SiteChrome>
      <AuthPanel
        title="Nhập mã xác thực"
        subtitle="Mật khẩu đã đúng. Mở Google Authenticator trên điện thoại và nhập mã của Minh Viet Travel."
        panelText={staffLogin.panelText}
        image={page.image}
        footer={null}
      >
        <TwoFactorLoginForm next={next} />
      </AuthPanel>
    </SiteChrome>
  )
}
