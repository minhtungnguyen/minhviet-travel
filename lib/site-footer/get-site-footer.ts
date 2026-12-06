import 'server-only'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { siteFooterSeed, type SiteFooter, type SiteFooterData } from '@/lib/site-footer/site-footer'
import { getPolicyPages } from '@/lib/support/get-policy-page'
import { isCareersPageLive } from '@/lib/careers/get-careers-page'
import { isTeamLive, type AboutPageContent } from '@/lib/about/about-page-content'

/** Paths that pointed at these pages before mục 12 (redirected in next.config.mjs). */
const LEGACY_POLICY_PATHS: Record<string, string> = {
  'dieu-khoan': '/policy/terms',
  'chinh-sach-bao-mat': '/policy/privacy',
  'huong-dan-thanh-toan': '/policy/payment',
}

/** Footer links of the mục 17 blocks, old paths included (they redirect in next.config.mjs). */
export const TEAM_LINK_PATHS = ['/about#doi-ngu', '/brand/leadership']
export const CAREERS_LINK_PATHS = ['/tuyen-dung', '/careers']

async function teamLive(): Promise<boolean> {
  try {
    return isTeamLive((await getCmsPageContent('about')) as AboutPageContent)
  } catch {
    return false
  }
}

/**
 * Footer: what Admin published, else the seed, plus the paths of pages and
 * blocks that are switched off (their links are hidden): policy pages,
 * Đội ngũ, Tuyển dụng. Never throws.
 */
export async function getSiteFooter(): Promise<SiteFooterData> {
  const [footer, policies, team, careers] = await Promise.all([
    getCmsPageContent('site-footer').catch((error: unknown) => {
      console.error('[site-footer] Không đọc được chân trang từ CMS, dùng mặc định.', error)
      return siteFooterSeed
    }),
    getPolicyPages(),
    teamLive(),
    isCareersPageLive(),
  ])
  const hiddenPaths = policies
    .filter((p) => !p.live)
    .flatMap((p) => [p.path, LEGACY_POLICY_PATHS[p.key]].filter(Boolean))
  if (!team) hiddenPaths.push(...TEAM_LINK_PATHS)
  if (!careers) hiddenPaths.push(...CAREERS_LINK_PATHS)
  return { ...(footer as SiteFooter), hiddenPaths }
}
