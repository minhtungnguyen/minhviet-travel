import 'server-only'
import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import { SupabaseCmsRepository } from '@/modules/cms/infrastructure/cms.repository'
import type { Database } from '@/shared/supabase/database.types'
import { applyShowroomOverrides, type ShowroomCmsSection } from '@/lib/showroom/cms-overrides'
import { comboCatalogSeed } from '@/lib/showroom/combo-catalog'
import { ticketCatalogSeed } from '@/lib/showroom/ticket-catalog'
import {
  showroomCatalogSchema,
  type ShowroomCatalog,
  type ShowroomDestination,
  type ShowroomKind,
  type ShowroomProduct,
} from '@/lib/showroom/schema'

/** `website_id` of "Minh Việt Travel" in database/seeds/0002_organization.sql. */
const SEED_MAIN_WEBSITE_ID = '00000000-0000-4000-8000-000000000003'
const LOCALE = 'vi'
export const SHOWROOM_CMS_REVALIDATE_SECONDS = 300

const seeds: Record<ShowroomKind, unknown> = {
  combo: comboCatalogSeed,
  've-vui-choi': ticketCatalogSeed,
}

/**
 * CMS layer is opt-in, like the homepage (`CMS_HOMEPAGE_SOURCE`): set
 * `CMS_SHOWROOM_SOURCE=database` on Vercel once the CMS page exists.
 * Off by default, so nothing changes in production until someone turns it on.
 */
function isShowroomCmsEnabled() {
  return process.env.CMS_SHOWROOM_SOURCE === 'database'
}

/**
 * Published sections of the CMS page whose slug equals the showroom kind.
 * Cookie-less anon client so pages stay static (ISR) and only what RLS
 * exposes publicly (published versions) can reach the site.
 */
const loadPublishedSections = unstable_cache(
  async (kind: ShowroomKind): Promise<ShowroomCmsSection[] | null> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anonKey) return null
    const client = createClient<Database>(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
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
  ['showroom-cms-published-sections'],
  { tags: ['cms-showroom'], revalidate: SHOWROOM_CMS_REVALIDATE_SECONDS },
)

/** The one seam every showroom page reads from: validated seed, optionally overlaid by the CMS. */
export const getShowroomCatalog = cache(async (kind: ShowroomKind): Promise<ShowroomCatalog> => {
  const seed = showroomCatalogSchema.parse(seeds[kind])
  if (!isShowroomCmsEnabled()) return seed

  let sections: ShowroomCmsSection[] | null
  try {
    sections = await loadPublishedSections(kind)
  } catch (error) {
    console.error(`[showroom] Không đọc được trang "${kind}" từ CMS, dùng dữ liệu mặc định.`, error)
    return seed
  }
  if (!sections || sections.length === 0) return seed

  const { catalog, rejected } = applyShowroomOverrides(seed, sections)
  for (const r of rejected) console.warn(`[showroom] Bỏ qua mục CMS (${kind}/${r.sectionKey}#${r.position}): ${r.reason}`)
  return catalog
})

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
