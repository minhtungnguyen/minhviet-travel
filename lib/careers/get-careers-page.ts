import 'server-only'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { isCareersLive, type CareersPageContent } from '@/lib/careers/careers-page-content'

export async function getCareersPage(): Promise<CareersPageContent> {
  return (await getCmsPageContent('tuyen-dung')) as CareersPageContent
}

/** Whether /tuyen-dung is switched on and has a post. Never throws. */
export async function isCareersPageLive(): Promise<boolean> {
  try {
    return isCareersLive(await getCareersPage())
  } catch {
    return false
  }
}
