import 'server-only'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { siteFooterSeed, type SiteFooter, type SiteFooterData } from '@/lib/site-footer/site-footer'
import { getPolicyPages } from '@/lib/support/get-policy-page'

/** Paths that pointed at these pages before mục 12 (redirected in next.config.mjs). */
const LEGACY_POLICY_PATHS: Record<string, string> = {
  'dieu-khoan': '/policy/terms',
  'chinh-sach-bao-mat': '/policy/privacy',
  'huong-dan-thanh-toan': '/policy/payment',
}

/**
 * Footer: what Admin published, else the seed, plus the paths of policy
 * pages that are switched off (their links are hidden). Never throws.
 */
export async function getSiteFooter(): Promise<SiteFooterData> {
  const [footer, policies] = await Promise.all([
    getCmsPageContent('site-footer').catch((error: unknown) => {
      console.error('[site-footer] Không đọc được chân trang từ CMS, dùng mặc định.', error)
      return siteFooterSeed
    }),
    getPolicyPages(),
  ])
  const hiddenPaths = policies
    .filter((p) => !p.live)
    .flatMap((p) => [p.path, LEGACY_POLICY_PATHS[p.key]].filter(Boolean))
  return { ...(footer as SiteFooter), hiddenPaths }
}
