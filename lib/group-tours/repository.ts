import 'server-only'
import { cache } from 'react'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { publicDataFetch } from '@/shared/cache/public-data'
import { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import type { GroupTour, GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'
import { groupToursSeed } from '@/lib/group-tours/group-tours-seed'
import { todayInVietnam } from '@/lib/group-tours/derive'
import type { SeatStatus } from '@/lib/supplier-sheets/model'
import { publicSpec } from '@/lib/group-tours/compare'
import { PickupRepository } from '@/lib/group-tour-pickups/repository'
import { withSeatStatus, type SeatAsks, type WithSeatAsks } from '@/lib/supplier-sheets/seats'
import { withPickups, type PublicPickup, type WithPickups } from '@/lib/group-tour-pickups/public'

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
  tours: PublicGroupTour[]
}

/** A published tour with its pickup points (none when the tour has no points yet). */
export type PublicGroupTour = GroupTour & WithPickups & WithSeatAsks

function fromSeed(market: GroupTourMarket): GroupTourData {
  return {
    market,
    source: 'seed',
    tours: groupToursSeed.filter((tour) => tour.market === market && tour.status === 'PUBLISHED'),
  }
}

type SeatRow = { tour_id: string; departure_date: string; status: SeatStatus | null; checked_at: string }

/** Status told by the suppliers' tables. An extra: before migration 0072, or when the read fails, tours show as before. */
async function publicSeats(client: SupabaseClient): Promise<Map<string, { date: string; status?: SeatStatus; checkedAt: string }[]>> {
  const byTour = new Map<string, { date: string; status?: SeatStatus; checkedAt: string }[]>()
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from('group_tour_seats').select('tour_id, departure_date, status, checked_at').not('status', 'is', null).gte('departure_date', todayInVietnam()).order('tour_id').order('departure_date').range(from, from + 999)
    if (error) {
      if (error.code !== '42P01' && error.code !== 'PGRST205') console.error('[group-tours] seats not read:', error.message)
      return byTour
    }
    const rows = (data ?? []) as SeatRow[]
    for (const r of rows) byTour.set(r.tour_id, [...(byTour.get(r.tour_id) ?? []), { date: r.departure_date, status: r.status ?? undefined, checkedAt: r.checked_at }])
    if (rows.length < 1000) return byTour
  }
}

type AskRow = { tour_id: string; departure_date: string | null; status: 'ASK' | 'OPEN' | 'FULL'; answered_at: string | null; valid_until: string | null }

/** Tours whose supplier must be asked for seats, and what they answered. Before migration 0084 there are none. */
async function publicSeatAsks(client: SupabaseClient): Promise<Map<string, SeatAsks>> {
  const byTour = new Map<string, SeatAsks>()
  // One row per tour and per answered date still ahead: far below the 1,000 rows of one answer, checked all the same.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.rpc('group_tour_seat_asks', {}, { get: true }).order('tour_id').order('departure_date').range(from, from + 999)
    if (error) {
      if (error.code !== '42883' && error.code !== 'PGRST202') console.error('[group-tours] seat asks not read:', error.message)
      return byTour
    }
    const rows = (data ?? []) as AskRow[]
    for (const r of rows) {
      const asks = byTour.get(r.tour_id) ?? { asking: true, answers: [] }
      if (r.status !== 'ASK' && r.departure_date && r.answered_at) asks.answers.push({ date: r.departure_date, status: r.status, at: r.answered_at, until: r.valid_until ?? undefined })
      byTour.set(r.tour_id, asks)
    }
    if (rows.length < 1000) return byTour
  }
}

async function fromDatabase(market: GroupTourMarket): Promise<GroupTourData | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return null
  try {
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: publicDataFetch('group-tours') } })
    const { data: website, error } = await client
      .from('websites')
      .select('id')
      .ilike('domain', MAIN_WEBSITE_DOMAIN)
      .is('deleted_at', null)
      .maybeSingle()
    if (error || !website) return null
    // Staff-only keys of the spec card (gợi ý gom nhóm đã bỏ qua) never reach the page.
    const tours = (await new GroupTourRepository(client).listPublished(website.id as string, market)).map(publicSpec)
    // Pickup points are an extra: a failed read shows "Khởi hành từ" as before, never an empty tour page.
    const pickups = await new PickupRepository(client)
      .publicForTours(website.id as string, tours.map((t) => t.id))
      .catch((error: unknown) => {
        console.error('[group-tours] pickup points not read:', error instanceof Error ? error.message : error)
        return new Map<string, PublicPickup[]>()
      })
    const [seats, asks] = await Promise.all([publicSeats(client), publicSeatAsks(client)])
    const now = Date.now()
    return { market, source: 'database', tours: tours.map((t) => withPickups(withSeatStatus(t, seats.get(t.id) ?? [], now, asks.get(t.id)), pickups.get(t.id) ?? [])) }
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
