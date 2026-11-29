import 'server-only'
import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import { homepageContentSeed } from '@/lib/cms/content/homepage.seed'
import { homepageContentSchema } from '@/lib/cms/schema'
import { HOMEPAGE_CMS_CACHE_TAG, HOMEPAGE_CMS_REVALIDATE_SECONDS, isHomepageCmsEnabled } from '@/lib/cms/homepage-cache'
import { applyHomepageOverrides, type CmsSectionInput } from '@/lib/cms/homepage-overrides'
import { SupabaseCmsRepository } from '@/modules/cms/infrastructure/cms.repository'
import type { Database } from '@/shared/supabase/database.types'
import type { HomepageContent } from '@/types/homepage'

/** `website_id` of "Minh Việt Travel" in database/seeds/0002_organization.sql. */
const SEED_MAIN_WEBSITE_ID = '00000000-0000-4000-8000-000000000003'
const HOME_LOCALE = 'vi'
const HOME_SLUG = 'home'

/**
 * Reads the PUBLISHED, current version of the HOME page from Supabase.
 *
 * Uses a cookie-less anon client on purpose: the homepage must stay
 * statically renderable (ISR), and anonymous reads are exactly what RLS
 * allows the public to see (`public_read_*_of_published_versions` in
 * database/policies/0002_public_content_policies.sql) — drafts and
 * in-review versions can never reach the public site through this path.
 *
 * Returns `null` (→ seed is used) when the
 * Supabase env vars are missing (e.g. a local build) or there is no
 * published HOME page. Throws when the query fails.
 */
const loadPublishedHomepageSections = unstable_cache(
  async (): Promise<CmsSectionInput[] | null> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anonKey) return null

    const client = createClient<Database>(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const websiteId = process.env.DEFAULT_WEBSITE_ID || SEED_MAIN_WEBSITE_ID
    // Errors are thrown (not turned into `null`) so a transient DB failure
    // is never cached for the whole revalidate window; the caller falls
    // back to the seed for this render only.
    const published = await new SupabaseCmsRepository(client).findPublishedPage(websiteId, HOME_LOCALE, HOME_SLUG)
    if (!published) return null
    return published.sections
      .sort((a, b) => a.position - b.position)
      .map((section) => ({
        sectionKey: section.sectionKey,
        blocks: [...section.blocks].sort((a, b) => a.position - b.position).map((b) => ({ config: b.config })),
      }))
  },
  ['cms-homepage-published-sections'],
  { tags: [HOMEPAGE_CMS_CACHE_TAG], revalidate: HOMEPAGE_CMS_REVALIDATE_SECONDS },
)

/**
 * The single seam every homepage section server component reads from.
 * Always starts from the validated static seed; when `CMS_HOMEPAGE_SOURCE`
 * is `database`, published CMS sections are layered on top of it (see
 * `applyHomepageOverrides` for the merge/validation rules).
 *
 * `cache()` de-dupes the work across the multiple section components that
 * each read their own slice of the same content within one render pass.
 */
export const getHomepageContent = cache(async (): Promise<HomepageContent> => {
  const seed = homepageContentSchema.parse(homepageContentSeed as unknown)
  if (!isHomepageCmsEnabled()) return seed

  let sections: CmsSectionInput[] | null
  try {
    sections = await loadPublishedHomepageSections()
  } catch (error) {
    console.error('[cms] Không đọc được trang chủ từ CMS, dùng nội dung mặc định.', error)
    return seed
  }
  if (!sections || sections.length === 0) return seed

  const { content, rejected } = applyHomepageOverrides(seed, sections)
  for (const r of rejected) {
    console.warn(`[cms] Bỏ qua section "${r.sectionKey}" của trang chủ: ${r.reason}`)
  }
  return content
})
