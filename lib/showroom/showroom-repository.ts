import 'server-only'
import { withReadableAlts } from '@/lib/showroom/image-alt'
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { publicDataFetch } from '@/shared/cache/public-data'
import { ShowroomRepository } from '@/modules/showroom/infrastructure/showroom.repository'
import type { ShowroomArea, ShowroomItem, ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'
import { showroomAreasSeed, showroomItemsSeed } from '@/lib/showroom/showroom-seed'

/**
 * The one seam /cruises and /hotels read from. Data comes from Supabase
 * (`showroom_items`, managed in /admin/showroom) when the tables exist;
 * otherwise from `lib/showroom/showroom-seed.ts`, so the pages keep
 * working before the migration is applied, in local dev without env vars,
 * and during `next build` on a branch preview.
 *
 * Uses a cookie-less anon client on purpose: the public pages stay
 * statically generated (ISR, see `revalidate` on each page) and RLS only
 * ever returns PUBLISHED rows to anon.
 */

const MAIN_WEBSITE_DOMAIN = 'minhviettravel.com'

export type ShowroomSource = 'database' | 'seed'

export interface ShowroomAreaGroup {
  area: ShowroomArea
  items: ShowroomItem[]
}

export interface ShowroomRegionGroup {
  region: string
  areas: ShowroomAreaGroup[]
}

export interface ShowroomData {
  kind: ShowroomKind
  source: ShowroomSource
  areas: ShowroomArea[]
  items: ShowroomItem[]
}

function fromSeed(kind: ShowroomKind): ShowroomData {
  return {
    kind,
    source: 'seed',
    areas: showroomAreasSeed.filter((area) => area.kind === kind),
    items: showroomItemsSeed.filter((item) => item.kind === kind && item.status === 'PUBLISHED'),
  }
}

async function fromDatabase(kind: ShowroomKind): Promise<ShowroomData | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return null

  try {
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: publicDataFetch('showroom') } })
    const { data: website, error } = await client
      .from('websites')
      .select('id')
      .ilike('domain', MAIN_WEBSITE_DOMAIN)
      .is('deleted_at', null)
      .maybeSingle()
    if (error || !website) return null

    const { items, areas } = await new ShowroomRepository(client).listPublished(website.id as string, kind)
    return { kind, source: 'database', areas, items }
  } catch (error) {
    // Most likely the showroom migration is not applied on this database yet.
    console.warn('[showroom] falling back to the code seed:', error instanceof Error ? error.message : error)
    return null
  }
}

export const getShowroom = cache(async (kind: ShowroomKind): Promise<ShowroomData> => {
  const data = (await fromDatabase(kind)) ?? fromSeed(kind)
  // File-name alts ("IMG_9901") become "<tên> – ảnh N" on the web; Admin still shows what was stored.
  return { ...data, items: data.items.map(withReadableAlts) }
})

export async function getShowroomItem(kind: ShowroomKind, slug: string) {
  const data = await getShowroom(kind)
  const item = data.items.find((candidate) => candidate.slug === slug)
  if (!item) return null
  const area = data.areas.find((candidate) => candidate.id === item.areaId)
  const related = data.items.filter((candidate) => candidate.id !== item.id && candidate.areaId === item.areaId).slice(0, 3)
  return { item, area, related, source: data.source }
}

const byFeaturedThenPosition = (a: ShowroomItem, b: ShowroomItem) =>
  Number(b.isFeatured) - Number(a.isFeatured) || a.position - b.position || a.name.localeCompare(b.name, 'vi')

/** Areas that have at least one published item, in area order. Empty areas are hidden. */
export function groupByArea(data: ShowroomData): ShowroomAreaGroup[] {
  return [...data.areas]
    .sort((a, b) => a.position - b.position)
    .map((area) => ({
      area,
      items: data.items.filter((item) => item.areaId === area.id).sort(byFeaturedThenPosition),
    }))
    .filter((group) => group.items.length > 0)
}

const REGION_ORDER = ['Miền Bắc', 'Miền Trung', 'Miền Nam', 'Quốc tế']

/** Hotels: areas grouped under their macro region (Miền Bắc / Miền Trung / Miền Nam). */
export function groupByRegion(data: ShowroomData): ShowroomRegionGroup[] {
  const groups = new Map<string, ShowroomAreaGroup[]>()
  for (const group of groupByArea(data)) {
    const region = group.area.region ?? 'Khác'
    groups.set(region, [...(groups.get(region) ?? []), group])
  }
  const rank = (region: string) => {
    const index = REGION_ORDER.indexOf(region)
    return index === -1 ? REGION_ORDER.length : index
  }
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, 'vi'))
    .map(([region, areas]) => ({ region, areas }))
}
