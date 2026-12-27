import 'server-only'
import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { PROCESS_START, PUBLIC_DATA_SECONDS } from '@/shared/cache/public-data'
import { createClient } from '@supabase/supabase-js'
import type { z } from 'zod'
import { ALL_CMS_PAGES_CACHE_TAG } from '@/lib/cms/homepage-cache'
import { applyContentOverrides, type CmsSectionInput } from '@/lib/cms/page-overrides'
import { CMS_PAGES, cmsPageCacheTag, type CmsPageDefinition, type CmsPageKey } from '@/lib/cms/page-registry'
import { SupabaseCmsRepository } from '@/modules/cms/infrastructure/cms.repository'
import type { Database } from '@/shared/supabase/database.types'

/** `website_id` of "Minh Việt Travel" in database/seeds/0002_organization.sql. */
export const SEED_MAIN_WEBSITE_ID = '00000000-0000-4000-8000-000000000003'
export const CMS_PAGE_LOCALE = 'vi'

export const cmsWebsiteId = () => process.env.DEFAULT_WEBSITE_ID || SEED_MAIN_WEBSITE_ID

/**
 * Published sections of one CMS page, read with a cookie-less anon client
 * (RLS only exposes PUBLISHED + current versions), cached per page and
 * expired on publish (tag `cms-page:<key>`). Returns null when Supabase
 * env vars are missing or nothing is published. Throws on a query error
 * so a transient failure is never cached.
 */
function publishedSectionsLoader(key: string) {
  return unstable_cache(
    async (): Promise<CmsSectionInput[] | null> => {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      if (!url || !anonKey) return null
      const client = createClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
      const published = await new SupabaseCmsRepository(client).findPublishedPage(cmsWebsiteId(), CMS_PAGE_LOCALE, key)
      if (!published) return null
      return published.sections
        .sort((a, b) => a.position - b.position)
        .map((section) => ({
          sectionKey: section.sectionKey,
          blocks: [...section.blocks].sort((a, b) => a.position - b.position).map((b) => ({ config: b.config })),
        }))
    },
    ['cms-page-published-sections', key, PROCESS_START],
    { tags: [cmsPageCacheTag(key), ALL_CMS_PAGES_CACHE_TAG], revalidate: PUBLIC_DATA_SECONDS },
  )
}

/**
 * Content of an editable page: the code seed with whatever is published in
 * Admin → Nội dung trang layered on top. Never throws; any failure gives
 * the seed, so the page can never go blank.
 */
export type CmsPageContent<K extends CmsPageKey> = z.infer<(typeof CMS_PAGES)[K]['schema']>

export const getCmsPageContent = cache(async <K extends CmsPageKey>(key: K): Promise<CmsPageContent<K>> => {
  const def = CMS_PAGES[key] as unknown as CmsPageDefinition
  const seed = def.schema.parse(def.seed) as CmsPageContent<K>
  let sections: CmsSectionInput[] | null = null
  try {
    sections = await publishedSectionsLoader(key)()
  } catch (error) {
    console.error(`[cms] Không đọc được trang "${key}" từ CMS, dùng nội dung mặc định.`, error)
  }
  if (!sections || sections.length === 0) return seed

  const readOnly = new Set(def.readOnlyKeys ?? [])
  const editable = sections.filter((s) => !readOnly.has(s.sectionKey))
  const { content, rejected } = applyContentOverrides(def.schema, seed as Record<string, unknown>, editable, def.label)
  for (const r of rejected) console.warn(`[cms] Bỏ qua section "${r.sectionKey}" của trang ${def.label}: ${r.reason}`)
  return content as CmsPageContent<K>
})
