import 'server-only'
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import type { GroupTour, GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'
import { groupToursSeed } from '@/lib/group-tours/group-tours-seed'
import { publicSpec } from '@/lib/group-tours/compare'

/**
 * The one seam the public tour ghép pages and homepage sections read from.
 * Supabase (`group_tours`, managed in /admin/tour-ghep) when the tables
 * exist; otherwise the code seed, so pages keep working before migration
 * 0031 is applied, in local dev and on branch previews.
 *
 * Cookie-less anon client: pages stay ISR and RLS only returns PUBLISHED.
 */

const MAIN_WEBSITE_DOMAIN = 'minhviettravel.com'

export type GroupTourSource = 'database' | 'seed'

export interface GroupTourData {
  market: GroupTourMarket
  source: GroupTourSource
  tours: GroupTour[]
}

function fromSeed(market: GroupTourMarket): GroupTourData {
  return {
    market,
    source: 'seed',
    tours: groupToursSeed.filter((tour) => tour.market === market && tour.status === 'PUBLISHED'),
  }
}

async function fromDatabase(market: GroupTourMarket): Promise<GroupTourData | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return null
  try {
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: website, error } = await client
      .from('websites')
      .select('id')
      .ilike('domain', MAIN_WEBSITE_DOMAIN)
      .is('deleted_at', null)
      .maybeSingle()
    if (error || !website) return null
    // Staff-only keys of the spec card (gợi ý gom nhóm đã bỏ qua) never reach the page.
    const tours = (await new GroupTourRepository(client).listPublished(website.id as string, market)).map(publicSpec)
    return { market, source: 'database', tours }
  } catch (error) {
    // Most likely migration 0031 is not applied on this database yet.
    console.warn('[group-tours] falling back to the code seed:', error instanceof Error ? error.message : error)
    return null
  }
}

export const getGroupTours = cache(async (market: GroupTourMarket): Promise<GroupTourData> => {
  return (await fromDatabase(market)) ?? fromSeed(market)
})

export async function getGroupTour(market: GroupTourMarket, slug: string) {
  const data = await getGroupTours(market)
  const tour = data.tours.find((candidate) => candidate.slug === slug)
  if (!tour) return null
  return { tour, all: data.tours, source: data.source }
}
