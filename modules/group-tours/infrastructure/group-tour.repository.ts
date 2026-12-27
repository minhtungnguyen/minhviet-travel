import { z } from 'zod'
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import type { TourListRow } from '@/lib/group-tours/admin-list'
import type { SuggestionRow } from '@/lib/group-tours/compare'
import { GALLERY_MIN } from '@/lib/group-tours/gallery-rules'
import { summarizePickups } from '@/lib/group-tour-pickups/schema'
import {
  departureSchema,
  groupTourSchema,
  priceOptionSchema,
  recurrenceSchema,
  type GroupTour,
  type GroupTourDeparture,
  type GroupTourInput,
  type GroupTourMarket,
  type TourSpec,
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
/** Migration 0052: price-policy columns (public) and the supplier (staff only). internal_code is public from policies/0043. */
const PRICING_PUBLIC_COLUMNS = 'child_percent, infant_percent, infant_age_under, child_age_under, group_discounts, compare_group, spec'
const PRICING_STAFF_COLUMNS = `${PRICING_PUBLIC_COLUMNS}, supplier_id, internal_code`
const PRICING_KEYS = ['child_percent', 'infant_percent', 'infant_age_under', 'child_age_under', 'group_discounts', 'compare_group', 'spec', 'supplier_id', 'internal_code'] as const
/** Migration 0053 (bước C): visa, ảnh mẫu hộ chiếu, form tải về. Public columns. */
const VISA_COLUMNS = 'visa_info, passport_sample, download_forms'
const VISA_KEYS = ['visa_info', 'passport_sample', 'download_forms'] as const

/**
 * Code can reach the VPS before migration 0052 runs on the database. Until
 * then every query falls back to the old columns (error 42703 / PGRST204)
 * and the new fields are simply empty. The "not there" answer is kept for
 * five minutes so pages do not pay a failed query each time.
 */
const isMissingColumn = (error: PostgrestError | null) => error?.code === '42703' || error?.code === 'PGRST204'
let pricingMissingUntil = 0
const pricingKnownMissing = () => Date.now() < pricingMissingUntil
const markPricingMissing = () => {
  pricingMissingUntil = Date.now() + 5 * 60_000
}
let visaMissingUntil = 0
const visaKnownMissing = () => Date.now() < visaMissingUntil
const markVisaMissing = () => {
  visaMissingUntil = Date.now() + 5 * 60_000
}
/** Before policies/0043 the anon role may not read internal_code (42501): the site then runs without tour codes. */
let codeDeniedUntil = 0
const isDenied = (error: PostgrestError | null) => error?.code === '42501'
/** Test hook. */
export function resetPricingColumnCache() {
  pricingMissingUntil = 0
  visaMissingUntil = 0
  codeDeniedUntil = 0
}
export const DEPARTURE_COLUMNS =
  'id, tour_id, departure_date, return_date, price_adult, price_child, price_child_note, price_infant, price_infant_note, single_supplement, seats_total, seats_available, status, note'
/** The dates of each tour, nested in its row. */
const TOUR_DEPARTURES = `group_tour_departures(${DEPARTURE_COLUMNS})`
/** PostgREST answers with at most this many rows. */
const PAGE_ROWS = 1000

/** Admin list: only what a row shows or a filter needs. `gallery->N` reads the first photos without the whole gallery. */
const LIST_COLUMNS = [
  'id, market, status, slug, name, route, code, internal_code, duration_days, duration_nights, region, countries, destinations, departure_cities, carrier, recurrence, price_options, supplier_id, internal_note, is_featured, position, updated_at, compare_group, spec->compareSkip',
  ...Array.from({ length: GALLERY_MIN }, (_, i) => `photo${i}:gallery->${i}->>src`),
  'group_tour_departures(departure_date, price_adult, status)',
  'group_tour_pickups(place_id, kind, time_mode, adjust_type, pickup_areas(name))',
].join(', ')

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
    childPercent: num(row.child_percent),
    infantPercent: num(row.infant_percent),
    infantAgeUnder: num(row.infant_age_under),
    childAgeUnder: num(row.child_age_under),
    groupDiscounts: orUndefined(row.group_discounts),
    compareGroup: orUndefined(row.compare_group),
    spec: row.spec && typeof row.spec === 'object' && Object.keys(row.spec as object).length ? row.spec : undefined,
    supplierId: orUndefined(row.supplier_id),
    internalCode: orUndefined(row.internal_code),
    visaInfo: orUndefined(row.visa_info),
    passportSample: orUndefined(row.passport_sample),
    downloadForms: orUndefined(row.download_forms),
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

function mapListRow(row: Row): TourListRow & SuggestionRow {
  const photos = Array.from({ length: GALLERY_MIN }, (_, i) => row[`photo${i}`] as string | null).filter((src): src is string => Boolean(src))
  const pickups = (row.group_tour_pickups ?? []) as Row[]
  const pickup = summarizePickups(
    pickups.map((p) => ({ placeId: orUndefined(p.place_id), kind: p.kind, timeMode: p.time_mode, adjustType: p.adjust_type })) as Parameters<typeof summarizePickups>[0],
  )
  return {
    id: row.id as string,
    market: row.market as GroupTourMarket,
    status: row.status as GroupTour['status'],
    slug: row.slug as string,
    name: row.name as string,
    route: orUndefined(row.route) as string | undefined,
    code: orUndefined(row.code) as string | undefined,
    internalCode: orUndefined(row.internal_code) as string | undefined,
    durationDays: Number(row.duration_days),
    durationNights: Number(row.duration_nights),
    region: row.region as string,
    countries: (row.countries ?? []) as string[],
    destinations: (row.destinations ?? []) as string[],
    departureCities: (row.departure_cities ?? []) as string[],
    carrier: orUndefined(row.carrier) as string | undefined,
    recurrence: recurrenceSchema.safeParse(row.recurrence).data,
    priceOptions: z.array(priceOptionSchema).safeParse(row.price_options).data ?? [],
    departures: ((row.group_tour_departures ?? []) as Row[]).map((d) => ({
      departureDate: d.departure_date as string,
      priceAdult: num(d.price_adult),
      status: d.status as GroupTourDeparture['status'],
    })),
    supplierId: orUndefined(row.supplier_id) as string | undefined,
    internalNote: orUndefined(row.internal_note) as string | undefined,
    isFeatured: Boolean(row.is_featured),
    position: Number(row.position ?? 0),
    updatedAt: String(row.updated_at ?? ''),
    cover: photos[0],
    photos: photos.length,
    pickupAreas: [...new Set(pickups.map((p) => (p.pickup_areas as Row | null)?.name as string | undefined).filter((name): name is string => Boolean(name)))],
    pickupTotal: pickup.total,
    pickupIncomplete: pickup.incomplete,
    compareGroup: orUndefined(row.compare_group) as string | undefined,
    compareSkip: (row.compareSkip ?? []) as string[],
  }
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
    child_percent: input.childPercent ?? null,
    infant_percent: input.infantPercent ?? null,
    infant_age_under: input.infantAgeUnder ?? 2,
    child_age_under: input.childAgeUnder ?? 12,
    group_discounts: input.groupDiscounts ?? [],
    compare_group: input.compareGroup ?? null,
    spec: input.spec ?? {},
    supplier_id: input.supplierId ?? null,
    internal_code: input.internalCode ?? null,
    visa_info: input.visaInfo ?? null,
    passport_sample: input.passportSample ?? null,
    download_forms: input.downloadForms ?? [],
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

/** A tour row read with TOUR_DEPARTURES, dates earliest first. */
function mapTourWithDepartures(row: Row): GroupTour | null {
  const departures = compact(((row.group_tour_departures ?? []) as Row[]).map(mapDepartureRow))
  return mapTourRow(row, departures.sort((a, b) => a.departureDate.localeCompare(b.departureDate)))
}

function without(row: Record<string, unknown>, keys: readonly string[]) {
  const copy = { ...row }
  for (const key of keys) delete copy[key]
  return copy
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

  /**
   * Every row of a tour query, 1,000 at a time (the most PostgREST returns in
   * one answer). The dates come nested in their tour: nested rows have no such
   * limit, while a separate query for the dates silently lost the farthest
   * ones once all tours together had more than 1,000.
   */
  private async allRows(run: (from: number, to: number) => PromiseLike<{ data: unknown; error: PostgrestError | null }>) {
    const rows: Row[] = []
    for (let from = 0; ; from += PAGE_ROWS) {
      const { data, error } = await run(from, from + PAGE_ROWS - 1)
      if (error) return { data: null, error }
      const page = (data ?? []) as Row[]
      rows.push(...page)
      if (page.length < PAGE_ROWS) return { data: rows, error: null }
    }
  }

  /**
   * Runs `run(columns)` with the 0052 columns (`extra`) and the 0053 columns,
   * dropping the newest group first while its migration is not applied.
   * 0053 is only ever applied after 0052.
   */
  private async withPricing<T extends { error: PostgrestError | null }>(base: string, extra: string, run: (columns: string) => PromiseLike<T>): Promise<T> {
    const groups: string[] = []
    if (!pricingKnownMissing()) {
      groups.push(extra)
      if (!visaKnownMissing()) groups.push(VISA_COLUMNS)
    }
    for (;;) {
      const result = await run([base, ...groups, TOUR_DEPARTURES].join(', '))
      if (!isMissingColumn(result.error) || groups.length === 0) return result
      if (groups.pop() === VISA_COLUMNS) markVisaMissing()
      else markPricingMissing()
    }
  }

  /** Public site: published tours of one website with their dates. RLS hides the rest. */
  async listPublished(websiteId: string, market?: GroupTourMarket) {
    const run = (columns: string) =>
      this.allRows((from, to) => {
        let query = this.db.from('group_tours').select(columns).eq('website_id', websiteId).eq('status', 'PUBLISHED').is('deleted_at', null)
        if (market) query = query.eq('market', market)
        return query.order('position').order('id').range(from, to)
      })
    const withCode = Date.now() >= codeDeniedUntil
    let { data, error } = await this.withPricing(PUBLIC_TOUR_COLUMNS, withCode ? `${PRICING_PUBLIC_COLUMNS}, internal_code` : PRICING_PUBLIC_COLUMNS, run)
    if (withCode && isDenied(error)) {
      codeDeniedUntil = Date.now() + 5 * 60_000
      ;({ data, error } = await this.withPricing(PUBLIC_TOUR_COLUMNS, PRICING_PUBLIC_COLUMNS, run))
    }
    if (error) this.fail(error, 'GroupTour')
    return compact((data ?? []).map(mapTourWithDepartures))
  }

  async listAll(websiteId: string, market?: GroupTourMarket) {
    const { data, error } = await this.withPricing(STAFF_TOUR_COLUMNS, PRICING_STAFF_COLUMNS, (columns) =>
      this.allRows((from, to) => {
        let query = this.db.from('group_tours').select(columns).eq('website_id', websiteId).is('deleted_at', null)
        if (market) query = query.eq('market', market)
        return query.order('position').order('id').range(from, to)
      }),
    )
    if (error) this.fail(error, 'GroupTour')
    return compact((data ?? []).map(mapTourWithDepartures))
  }

  /** Both markets, one light row per tour, for the Admin list. Dates before `today` are left out. */
  async listForAdminTable(websiteId: string, today: string) {
    const { data, error } = await this.allRows((from, to) =>
      this.db
        .from('group_tours')
        .select(LIST_COLUMNS)
        .eq('website_id', websiteId)
        .is('deleted_at', null)
        .gte('group_tour_departures.departure_date', today)
        .order('position')
        .order('id')
        .range(from, to),
    )
    if (error) this.fail(error, 'GroupTour')
    return (data ?? []).map(mapListRow)
  }

  async findById(id: string) {
    const { data, error } = await this.withPricing(`${STAFF_TOUR_COLUMNS}, website_id`, PRICING_STAFF_COLUMNS, (columns) =>
      this.db.from('group_tours').select(columns).eq('id', id).is('deleted_at', null).maybeSingle(),
    )
    if (error) this.fail(error, 'GroupTour')
    if (!data) return null
    const row = data as unknown as Row
    const tour = mapTourWithDepartures(row)
    return tour ? { ...tour, websiteId: row.website_id as string } : null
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

  /** Writes with the 0052 + 0053 columns; before a migration, retries without its columns. */
  private async writeRow<T extends { error: PostgrestError | null }>(row: Record<string, unknown>, run: (row: Record<string, unknown>) => PromiseLike<T>): Promise<T> {
    if (!pricingKnownMissing()) {
      if (!visaKnownMissing()) {
        const result = await run(row)
        if (!isMissingColumn(result.error)) return result
        markVisaMissing()
      }
      const result = await run(without(row, VISA_KEYS))
      if (!isMissingColumn(result.error)) return result
      markPricingMissing()
    }
    return run(without(row, [...PRICING_KEYS, ...VISA_KEYS]))
  }

  async create(input: GroupTourInput, userId: string) {
    const { data, error } = await this.writeRow({ ...toTourRow(input), created_by: userId, updated_by: userId }, (row) =>
      this.db.from('group_tours').insert(row).select('id').single(),
    )
    if (error) this.fail(error, 'GroupTour')
    return (data as Row).id as string
  }

  async update(id: string, input: GroupTourInput, userId: string) {
    const { error } = await this.writeRow({ ...toTourRow(input), updated_by: userId }, (row) =>
      this.db.from('group_tours').update(row).eq('id', id),
    )
    if (error) this.fail(error, 'GroupTour')
  }

  /**
   * Bước D1: only "nhóm cùng hành trình" and the spec card, so the group
   * panel never overwrites the rest of a tour another person is editing.
   */
  async updateCompare(id: string, patch: { compareGroup?: string | null; spec?: TourSpec }, userId: string) {
    const row: Record<string, unknown> = { updated_by: userId }
    if (patch.compareGroup !== undefined) row.compare_group = patch.compareGroup
    if (patch.spec !== undefined) row.spec = patch.spec
    const { error } = await this.db.from('group_tours').update(row).eq('id', id)
    if (error) this.fail(error, 'GroupTour')
  }

  /** Every internal code already used (hidden tours too, with or without MV_), for the next number. Staff only (RLS). */
  async listInternalCodes(websiteId: string, prefix: string): Promise<string[]> {
    if (pricingKnownMissing()) return []
    const { data, error } = await this.db
      .from('group_tours')
      .select('internal_code')
      .eq('website_id', websiteId)
      .like('internal_code', `%${prefix}%`)
    if (isMissingColumn(error)) {
      markPricingMissing()
      return []
    }
    if (error) this.fail(error, 'GroupTour')
    return ((data ?? []) as Row[]).map((r) => String(r.internal_code))
  }

  /** True once migration 0053 is on the database (visa / hộ chiếu / form tải về). */
  async visaColumnsReady(): Promise<boolean> {
    if (pricingKnownMissing() || visaKnownMissing()) return false
    const { error } = await this.db.from('group_tours').select('download_forms').limit(1)
    if (isMissingColumn(error)) {
      markVisaMissing()
      return false
    }
    return !error
  }

  /** True once migration 0052 is on the database (the admin hides the new fields before that). */
  async pricingColumnsReady(): Promise<boolean> {
    if (pricingKnownMissing()) return false
    const { error } = await this.db.from('group_tours').select('internal_code').limit(1)
    if (isMissingColumn(error)) {
      markPricingMissing()
      return false
    }
    return !error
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
