import 'server-only'
import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { ALL_CMS_PAGES_CACHE_TAG } from '@/lib/cms/homepage-cache'
import { PROCESS_START, PUBLIC_DATA_SECONDS } from '@/shared/cache/public-data'
import { createClient } from '@supabase/supabase-js'
import { SupabaseCmsRepository } from '@/modules/cms/infrastructure/cms.repository'
import type { Database } from '@/shared/supabase/database.types'
import { applyShowroomCms, showroomCmsSeed, toShowroomView, type ShowroomCmsSection } from '@/lib/showroom/cms-content'
import type { ShowroomPageContent } from '@/lib/showroom/page-content'
import type { ShowroomCatalog, ShowroomDestination, ShowroomKind, ShowroomProduct } from '@/lib/showroom/schema'

/** `website_id` of "Minh Việt Travel" in database/seeds/0002_organization.sql. */
const SEED_MAIN_WEBSITE_ID = '00000000-0000-4000-8000-000000000003'
const LOCALE = 'vi'

/** Same tag the Admin page editor expires on "Xuất bản". */
export const showroomCacheTag = (kind: ShowroomKind) => `cms-page:${kind}`

/**
 * Published sections of the CMS page whose slug equals the showroom kind
 * (edited in Admin → Nội dung trang). Cookie-less anon client so pages stay
 * static (ISR) and only published versions can reach the site. Throws on a
 * query error so a transient failure is never cached.
 */
function publishedSections(kind: ShowroomKind) {
  return unstable_cache(
    async (): Promise<ShowroomCmsSection[] | null> => {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      if (!url || !anonKey) return null
      const client = createClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
      const websiteId = process.env.DEFAULT_WEBSITE_ID || SEED_MAIN_WEBSITE_ID
      const published = await new SupabaseCmsRepository(client).findPublishedPage(websiteId, LOCALE, kind)
      if (!published) return null
      return [...published.sections]
        .sort((a, b) => a.position - b.position)
        .map((section) => ({
          sectionKey: section.sectionKey,
          blocks: [...section.blocks].sort((a, b) => a.position - b.position).map((b) => ({ config: b.config })),
        }))
    },
    ['showroom-cms-published-sections', kind, PROCESS_START],
    { tags: [showroomCacheTag(kind), ALL_CMS_PAGES_CACHE_TAG], revalidate: PUBLIC_DATA_SECONDS },
  )
}

/**
 * The one seam every showroom page reads from: code seed with whatever is
 * published in Admin layered on top. Never throws; any failure gives the seed.
 */
export const getShowroomData = cache(async (kind: ShowroomKind): Promise<{ page: ShowroomPageContent; catalog: ShowroomCatalog }> => {
  const seed = showroomCmsSeed(kind)
  let sections: ShowroomCmsSection[] | null = null
  try {
    sections = await publishedSections(kind)()
  } catch (error) {
    console.error(`[showroom] Không đọc được trang "${kind}" từ CMS, dùng dữ liệu mặc định.`, error)
  }
  if (!sections || sections.length === 0) return toShowroomView(kind, seed)
  const { content, rejected } = applyShowroomCms(seed, sections)
  for (const r of rejected) console.warn(`[showroom] Bỏ qua mục CMS (${kind}/${r.sectionKey}): ${r.reason}`)
  return toShowroomView(kind, content)
})

export const getShowroomCatalog = async (kind: ShowroomKind) => (await getShowroomData(kind)).catalog
export const getShowroomPage = async (kind: ShowroomKind) => (await getShowroomData(kind)).page

export type ShowroomGroup = { destination: ShowroomDestination; products: ShowroomProduct[] }

/** Published products grouped by destination, both in `order`. Empty groups are dropped. */
export function groupByDestination(catalog: ShowroomCatalog): ShowroomGroup[] {
  const published = catalog.products.filter((p) => p.status === 'published').sort((a, b) => a.order - b.order)
  return [...catalog.destinations]
    .sort((a, b) => a.order - b.order)
    .map((destination) => ({ destination, products: published.filter((p) => p.destinationSlug === destination.slug) }))
    .filter((group) => group.products.length > 0)
}

export function findProduct(catalog: ShowroomCatalog, slug: string) {
  const product = catalog.products.find((p) => p.slug === slug && p.status === 'published')
  if (!product) return null
  const destination = catalog.destinations.find((d) => d.slug === product.destinationSlug)
  if (!destination) return null
  return { product, destination }
}

export function relatedProducts(catalog: ShowroomCatalog, product: ShowroomProduct, limit = 3) {
  const others = catalog.products.filter((p) => p.status === 'published' && p.slug !== product.slug)
  const sameDestination = others.filter((p) => p.destinationSlug === product.destinationSlug)
  const rest = others.filter((p) => p.destinationSlug !== product.destinationSlug && p.featured)
  return [...sameDestination, ...rest].slice(0, limit)
}
