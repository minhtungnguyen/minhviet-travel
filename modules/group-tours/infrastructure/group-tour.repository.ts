import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import {
  departureSchema,
  groupTourSchema,
  type GroupTour,
  type GroupTourDeparture,
  type GroupTourInput,
  type GroupTourMarket,
} from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * `group_tours` / `group_tour_departures` (database/migrations/
 * 0031_group_tours.sql) are not in the generated database types yet, so
 * this talks to them through an untyped client and parses every row with
 * the Zod schemas (same approach as the showroom repository).
 */
type UntypedClient = SupabaseClient
type Row = Record<string, unknown>

const PUBLIC_TOUR_COLUMNS =
  'id, market, code, slug, name, route, summary, duration_days, duration_nights, departure_cities, region, countries, destinations, themes, transport_modes, carrier, transport_legs, transport_note, hotel_stars_min, hotel_stars_max, hotel_note, group_size_note, single_supplement_note, recurrence, price_options, highlights, itinerary, includes, excludes, child_policy, notes, cancellation_policy, gallery, is_featured, position, status, seo_title, seo_description, updated_at'
const STAFF_TOUR_COLUMNS = `${PUBLIC_TOUR_COLUMNS}, internal_note, source_ref`
const DEPARTURE_COLUMNS =
  'id, tour_id, departure_date, return_date, price_adult, price_child, price_child_note, price_infant, price_infant_note, single_supplement, seats_total, seats_available, status, note'

const orUndefined = <T>(value: T | null | undefined) => (value === null ? undefined : value)
const num = (value: unknown) => (value === null || value === undefined ? undefined : Number(value))

export function mapDepartureRow(row: Row): GroupTourDeparture | null {
  const parsed = departureSchema.safeParse({
    id: row.id,
    departureDate: row.departure_date,
    returnDate: orUndefined(row.return_date),
    priceAdult: num(row.price_adult),
    priceChild: num(row.price_child),
    priceChildNote: orUndefined(row.price_child_note),
    priceInfant: num(row.price_infant),
    priceInfantNote: orUndefined(row.price_infant_note),
    singleSupplement: num(row.single_supplement),
    seatsTotal: num(row.seats_total),
    seatsAvailable: num(row.seats_available),
    status: row.status,
    note: orUndefined(row.note),
  })
  return parsed.success ? parsed.data : null
}

export function mapTourRow(row: Row, departures: GroupTourDeparture[]): GroupTour | null {
  const parsed = groupTourSchema.safeParse({
    id: row.id,
    market: row.market,
    code: orUndefined(row.code),
    slug: row.slug,
    name: row.name,
    route: orUndefined(row.route),
    summary: row.summary,
    durationDays: row.duration_days,
    durationNights: row.duration_nights,
    departureCities: row.departure_cities ?? [],
    region: row.region,
    countries: row.countries ?? [],
    destinations: row.destinations ?? [],
    themes: row.themes ?? [],
    transportModes: row.transport_modes ?? [],
    carrier: orUndefined(row.carrier),
    transportLegs: row.transport_legs ?? [],
    transportNote: orUndefined(row.transport_note),
    hotelStarsMin: orUndefined(row.hotel_stars_min),
    hotelStarsMax: orUndefined(row.hotel_stars_max),
    hotelNote: orUndefined(row.hotel_note),
    groupSizeNote: orUndefined(row.group_size_note),
    singleSupplementNote: orUndefined(row.single_supplement_note),
    recurrence: orUndefined(row.recurrence),
    priceOptions: row.price_options ?? [],
    highlights: row.highlights ?? [],
    itinerary: row.itinerary ?? [],
    includes: row.includes ?? [],
    excludes: row.excludes ?? [],
    childPolicy: row.child_policy ?? [],
    notes: row.notes ?? [],
    cancellationPolicy: row.cancellation_policy ?? [],
    gallery: row.gallery ?? [],
    departures,
    internalNote: orUndefined(row.internal_note),
    sourceRef: orUndefined(row.source_ref),
    isFeatured: row.is_featured ?? false,
    position: row.position ?? 0,
    status: row.status,
    seoTitle: orUndefined(row.seo_title),
    seoDescription: orUndefined(row.seo_description),
    updatedAt: orUndefined(row.updated_at),
  })
  if (!parsed.success) {
    console.error('[group-tours] skipped an invalid tour row', row.id, parsed.error.issues.slice(0, 3))
    return null
  }
  return parsed.data
}

function toTourRow(input: GroupTourInput) {
  return {
    website_id: input.websiteId,
    market: input.market,
    code: input.code ?? null,
    slug: input.slug,
    name: input.name,
    route: input.route ?? null,
    summary: input.summary,
    duration_days: input.durationDays,
    duration_nights: input.durationNights,
    departure_cities: input.departureCities,
    region: input.region,
    countries: input.countries,
    destinations: input.destinations,
    themes: input.themes,
    transport_modes: input.transportModes,
    carrier: input.carrier ?? null,
    transport_legs: input.transportLegs,
    transport_note: input.transportNote ?? null,
    hotel_stars_min: input.hotelStarsMin ?? null,
    hotel_stars_max: input.hotelStarsMax ?? null,
    hotel_note: input.hotelNote ?? null,
    group_size_note: input.groupSizeNote ?? null,
    single_supplement_note: input.singleSupplementNote ?? null,
    recurrence: input.recurrence ?? null,
    price_options: input.priceOptions,
    highlights: input.highlights,
    itinerary: input.itinerary,
    includes: input.includes,
    excludes: input.excludes,
    child_policy: input.childPolicy,
    notes: input.notes,
    cancellation_policy: input.cancellationPolicy,
    gallery: input.gallery,
    internal_note: input.internalNote ?? null,
    source_ref: input.sourceRef ?? null,
    is_featured: input.isFeatured,
    position: input.position,
    status: input.status,
    seo_title: input.seoTitle ?? null,
    seo_description: input.seoDescription ?? null,
  }
}

function toDepartureRow(tourId: string, d: GroupTourDeparture) {
  return {
    tour_id: tourId,
    departure_date: d.departureDate,
    return_date: d.returnDate ?? null,
    price_adult: d.priceAdult ?? null,
    price_child: d.priceChild ?? null,
    price_child_note: d.priceChildNote ?? null,
    price_infant: d.priceInfant ?? null,
    price_infant_note: d.priceInfantNote ?? null,
    single_supplement: d.singleSupplement ?? null,
    seats_total: d.seatsTotal ?? null,
    seats_available: d.seatsAvailable ?? null,
    status: d.status,
    note: d.note ?? null,
  }
}

const compact = <T>(rows: (T | null)[]) => rows.filter((row): row is T => row !== null)

export class GroupTourRepository {
  private readonly db: UntypedClient

  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as UntypedClient
  }

  private fail(error: PostgrestError, context: string): never {
    throw mapDatabaseError(error, context)
  }

  private async attachDepartures(rows: Row[]): Promise<GroupTour[]> {
    if (rows.length === 0) return []
    const ids = rows.map((r) => r.id as string)
    const { data, error } = await this.db
      .from('group_tour_departures')
      .select(DEPARTURE_COLUMNS)
      .in('tour_id', ids)
      .order('departure_date')
    if (error) this.fail(error, 'GroupTourDeparture')
    const byTour = new Map<string, GroupTourDeparture[]>()
    for (const row of (data ?? []) as Row[]) {
      const departure = mapDepartureRow(row)
      if (!departure) continue
      const key = row.tour_id as string
      byTour.set(key, [...(byTour.get(key) ?? []), departure])
    }
    return compact(rows.map((row) => mapTourRow(row, byTour.get(row.id as string) ?? [])))
  }

  /** Public site: published tours of one website with their dates. RLS hides the rest. */
  async listPublished(websiteId: string, market?: GroupTourMarket) {
    let query = this.db
      .from('group_tours')
      .select(PUBLIC_TOUR_COLUMNS)
      .eq('website_id', websiteId)
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .order('position')
    if (market) query = query.eq('market', market)
    const { data, error } = await query
    if (error) this.fail(error, 'GroupTour')
    return this.attachDepartures((data ?? []) as Row[])
  }

  async listAll(websiteId: string, market?: GroupTourMarket) {
    let query = this.db.from('group_tours').select(STAFF_TOUR_COLUMNS).eq('website_id', websiteId).is('deleted_at', null).order('position')
    if (market) query = query.eq('market', market)
    const { data, error } = await query
    if (error) this.fail(error, 'GroupTour')
    return this.attachDepartures((data ?? []) as Row[])
  }

  async findById(id: string) {
    const { data, error } = await this.db
      .from('group_tours')
      .select(`${STAFF_TOUR_COLUMNS}, website_id`)
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle()
    if (error) this.fail(error, 'GroupTour')
    if (!data) return null
    const [tour] = await this.attachDepartures([data as Row])
    return tour ? { ...tour, websiteId: (data as Row).website_id as string } : null
  }

  /** Import matching: by code first, then by market + slug. */
  async findForImport(websiteId: string, market: GroupTourMarket, code: string | undefined, slug: string) {
    if (code) {
      const { data, error } = await this.db
        .from('group_tours')
        .select('id')
        .eq('website_id', websiteId)
        .ilike('code', code)
        .is('deleted_at', null)
        .maybeSingle()
      if (error) this.fail(error, 'GroupTour')
      if (data) return this.findById((data as Row).id as string)
    }
    const { data, error } = await this.db
      .from('group_tours')
      .select('id')
      .eq('website_id', websiteId)
      .eq('market', market)
      .ilike('slug', slug)
      .is('deleted_at', null)
      .maybeSingle()
    if (error) this.fail(error, 'GroupTour')
    return data ? this.findById((data as Row).id as string) : null
  }

  async create(input: GroupTourInput, userId: string) {
    const { data, error } = await this.db
      .from('group_tours')
      .insert({ ...toTourRow(input), created_by: userId, updated_by: userId })
      .select('id')
      .single()
    if (error) this.fail(error, 'GroupTour')
    return (data as Row).id as string
  }

  async update(id: string, input: GroupTourInput, userId: string) {
    const { error } = await this.db
      .from('group_tours')
      .update({ ...toTourRow(input), updated_by: userId })
      .eq('id', id)
    if (error) this.fail(error, 'GroupTour')
  }

  /** Makes the stored dates exactly `departures`: upsert by date, delete dates no longer listed. */
  async replaceDepartures(tourId: string, departures: GroupTourDeparture[]) {
    const keep = departures.map((d) => d.departureDate)
    let remove = this.db.from('group_tour_departures').delete().eq('tour_id', tourId)
    if (keep.length) remove = remove.not('departure_date', 'in', `(${keep.join(',')})`)
    const removed = await remove
    if (removed.error) this.fail(removed.error, 'GroupTourDeparture')
    if (!departures.length) return
    const { error } = await this.db
      .from('group_tour_departures')
      .upsert(
        departures.map((d) => toDepartureRow(tourId, d)),
        { onConflict: 'tour_id,departure_date' },
      )
    if (error) this.fail(error, 'GroupTourDeparture')
  }

  async softDelete(id: string, userId: string) {
    const { error } = await this.db
      .from('group_tours')
      .update({ deleted_at: new Date().toISOString(), status: 'ARCHIVED', updated_by: userId })
      .eq('id', id)
    if (error) this.fail(error, 'GroupTour')
  }
}
