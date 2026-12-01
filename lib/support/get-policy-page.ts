import 'server-only'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { POLICY_PAGES, isPolicyLive, type PolicyPageContent, type PolicyPageKey } from '@/lib/support/policy-pages'

export async function getPolicyPage(key: PolicyPageKey): Promise<PolicyPageContent> {
  return (await getCmsPageContent(key)) as PolicyPageContent
}

/** Every footer policy page with whether it is switched on. Never throws. */
export async function getPolicyPages() {
  const keys = Object.keys(POLICY_PAGES) as PolicyPageKey[]
  return Promise.all(
    keys.map(async (key) => {
      let live = false
      try {
        live = isPolicyLive(await getPolicyPage(key))
      } catch {
        live = false
      }
      return { key, path: POLICY_PAGES[key].path, live }
    }),
  )
}
