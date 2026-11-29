import 'server-only'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { siteMenuSeed, type SiteMenu } from '@/lib/site-menu/site-menu'

/** Header menu: what Admin published, else the code seed. Never throws. */
export async function getSiteMenu(): Promise<SiteMenu> {
  try {
    return (await getCmsPageContent('site-menu')) as SiteMenu
  } catch (error) {
    console.error('[site-menu] Không đọc được menu từ CMS, dùng menu mặc định.', error)
    return siteMenuSeed
  }
}
