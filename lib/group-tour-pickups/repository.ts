import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import {
  pickupInputSchema,
  summarizePickups,
  type PickupArea,
  type PickupAreaInput,
  type PickupCost,
  type PickupInput,
  type PickupPlace,
  type PickupPlaceInput,
  type PickupSummary,
  type TourPickup,
} from '@/lib/group-tour-pickups/schema'
import { toPublicPickups, type PublicPickup } from '@/lib/group-tour-pickups/public'

type Row = Record<string, unknown>

/** Before migration 0062 the tables are not there: readers get null and the admin hides the panel. */
const isMissingTable = (error: PostgrestError | null) => error?.code === '42P01' || error?.code === 'PGRST205'

const AREA_COLUMNS = 'id, name, slug, position, is_active'
const PLACE_COLUMNS = 'id, area_id, kind, name, address, map_url, is_default, is_active'
/** What visitors may read (policies/0044 grants anon no `is_default`). */
const PUBLIC_PLACE_COLUMNS = 'id, area_id, kind, name, address, map_url, is_active'
const PICKUP_COLUMNS =
  'id, tour_id, position, route_label, area_id, place_id, kind, time_mode, pickup_time, pickup_time_to, day_offset, adjust_type, adjust_unit, amount_adult, amount_child, amount_infant, dropoff_note, note'

const text = (v: unknown) => (v === null || v === undefined || v === '' ? undefined : String(v))
const num = (v: unknown) => (v === null || v === undefined ? undefined : Number(v))
/** Postgres sends "22:00:00". */
const clock = (v: unknown) => text(v)?.slice(0, 5)

const mapArea = (row: Row): PickupArea => ({
  id: String(row.id),
  name: String(row.name),
  slug: String(row.slug),
  position: Number(row.position),
  isActive: row.is_active !== false,
})

const mapPlace = (row: Row): PickupPlace => ({
  id: String(row.id),
  areaId: String(row.area_id),
  kind: row.kind as PickupPlace['kind'],
  name: String(row.name),
  address: text(row.address),
  mapUrl: text(row.map_url),
  isDefault: row.is_default === true,
  isActive: row.is_active !== false,
})

export function mapPickupRow(row: Row): TourPickup | null {
  const parsed = pickupInputSchema.safeParse({
    id: row.id,
    routeLabel: text(row.route_label),
    areaId: row.area_id,
    placeId: text(row.place_id),
    kind: row.kind,
    timeMode: row.time_mode,
    time: clock(row.pickup_time),
    timeTo: clock(row.pickup_time_to),
    dayOffset: Number(row.day_offset ?? 0),
    adjustType: row.adjust_type,
    adjustUnit: row.adjust_unit,
    amountAdult: num(row.amount_adult),
    amountChild: num(row.amount_child),
    amountInfant: num(row.amount_infant),
    dropoffNote: text(row.dropoff_note),
    note: text(row.note),
  })
  if (!parsed.success) {
    console.error('[group-tour-pickups] skipped an invalid row', row.id, parsed.error.issues.slice(0, 2))
    return null
  }
  return { ...parsed.data, id: String(row.id), tourId: String(row.tour_id) }
}

const toPickupRow = (tourId: string, position: number, p: PickupInput) => ({
  tour_id: tourId,
  position,
  route_label: p.routeLabel ?? null,
  area_id: p.areaId,
  place_id: p.placeId ?? null,
  kind: p.kind,
  time_mode: p.timeMode,
  pickup_time: p.time ?? null,
  pickup_time_to: p.timeTo ?? null,
  day_offset: p.dayOffset,
  adjust_type: p.adjustType,
  adjust_unit: p.adjustUnit,
  amount_adult: p.amountAdult ?? null,
  amount_child: p.amountChild ?? null,
  amount_infant: p.amountInfant ?? null,
  dropoff_note: p.dropoffNote ?? null,
  note: p.note ?? null,
})

const toPlaceRow = (p: PickupPlaceInput) => ({
  area_id: p.areaId,
  kind: p.kind,
  name: p.name,
  address: p.address ?? null,
  map_url: p.mapUrl ?? null,
  is_default: p.isDefault,
  is_active: p.isActive,
})

export class PickupRepository {
  private readonly db: SupabaseClient

  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as SupabaseClient
  }

  private fail(error: PostgrestError, context: string): never {
    throw mapDatabaseError(error, context)
  }

  /** null = migration 0062 is not on this database yet. Hidden areas and places included (the admin decides). */
  async catalogue(websiteId: string): Promise<{ areas: PickupArea[]; places: PickupPlace[] } | null> {
    const areas = await this.db.from('pickup_areas').select(AREA_COLUMNS).eq('website_id', websiteId).order('position').order('name')
    if (isMissingTable(areas.error)) return null
    if (areas.error) this.fail(areas.error, 'PickupArea')
    const list = ((areas.data ?? []) as Row[]).map(mapArea)
    if (!list.length) return { areas: [], places: [] }
    const places = await this.db
      .from('pickup_places')
      .select(PLACE_COLUMNS)
      .in('area_id', list.map((a) => a.id))
      .order('name')
    if (places.error) this.fail(places.error, 'PickupPlace')
    return { areas: list, places: ((places.data ?? []) as Row[]).map(mapPlace) }
  }

  async listForTour(tourId: string): Promise<TourPickup[]> {
    const { data, error } = await this.db.from('group_tour_pickups').select(PICKUP_COLUMNS).eq('tour_id', tourId).order('position')
    if (error) this.fail(error, 'GroupTourPickup')
    return ((data ?? []) as Row[]).map(mapPickupRow).filter((p): p is TourPickup => p !== null)
  }

  /** Points of many tours, in route order. null = migration 0062 is not on this database yet. */
  async listForTours(tourIds: string[]): Promise<Map<string, TourPickup[]> | null> {
    const byTour = new Map<string, TourPickup[]>()
    // Pages of 1.000 rows (PostgREST limit), 100 tours per request so the URL stays short.
    for (let i = 0; i < tourIds.length; i += 100) {
      const ids = tourIds.slice(i, i + 100)
      for (let from = 0; ; from += 1000) {
        const { data, error } = await this.db
          .from('group_tour_pickups')
          .select(PICKUP_COLUMNS)
          .in('tour_id', ids)
          .order('tour_id')
          .order('position')
          .order('id')
          .range(from, from + 999)
        if (isMissingTable(error)) return null
        if (error) this.fail(error, 'GroupTourPickup')
        const rows = (data ?? []) as Row[]
        for (const row of rows) {
          const pickup = mapPickupRow(row)
          if (pickup) byTour.set(pickup.tourId, [...(byTour.get(pickup.tourId) ?? []), pickup])
        }
        if (rows.length < 1000) break
      }
    }
    return byTour
  }

  /** Counts per tour for the admin list. null = migration 0062 is not on this database yet. */
  async summaries(tourIds: string[]): Promise<Map<string, PickupSummary> | null> {
    const byTour = await this.listForTours(tourIds)
    return byTour && new Map([...byTour].map(([id, list]) => [id, summarizePickups(list)]))
  }

  /** What the website shows, per tour. Works with the anon key; empty before migration 0062. */
  async publicForTours(websiteId: string, tourIds: string[]): Promise<Map<string, PublicPickup[]>> {
    if (!tourIds.length) return new Map()
    const [areas, points] = await Promise.all([
      this.db.from('pickup_areas').select(AREA_COLUMNS).eq('website_id', websiteId).eq('is_active', true),
      this.listForTours(tourIds),
    ])
    if (isMissingTable(areas.error) || !points?.size) return new Map()
    if (areas.error) this.fail(areas.error, 'PickupArea')
    const areaList = ((areas.data ?? []) as Row[]).map(mapArea)
    const placeIds = [...new Set([...points.values()].flat().flatMap((p) => p.placeId ?? []))]
    const places: PickupPlace[] = []
    for (let i = 0; i < placeIds.length; i += 100) {
      const { data, error } = await this.db.from('pickup_places').select(PUBLIC_PLACE_COLUMNS).in('id', placeIds.slice(i, i + 100))
      if (error) this.fail(error, 'PickupPlace')
      places.push(...((data ?? []) as Row[]).map(mapPlace))
    }
    return new Map([...points].map(([id, list]) => [id, toPublicPickups(list, areaList, places)]))
  }

  /**
   * Writes `list` in this order. Known points are updated in place, never
   * re-created: their giá vốn row hangs on the id. The caller has checked
   * that every id belongs to this tour.
   */
  async writeForTour(tourId: string, list: PickupInput[]) {
    const update = list.map((p, i) => ({ p, i })).filter(({ p }) => p.id)
    const insert = list.map((p, i) => ({ p, i })).filter(({ p }) => !p.id)
    if (insert.length) {
      const { error } = await this.db.from('group_tour_pickups').insert(insert.map(({ p, i }) => toPickupRow(tourId, i, p)))
      if (error) this.fail(error, 'GroupTourPickup')
    }
    if (update.length) {
      const { error } = await this.db
        .from('group_tour_pickups')
        .upsert(update.map(({ p, i }) => ({ id: p.id, ...toPickupRow(tourId, i, p) })), { onConflict: 'id' })
      if (error) this.fail(error, 'GroupTourPickup')
    }
  }

  async deletePoints(tourId: string, ids: string[]) {
    if (!ids.length) return
    const { error } = await this.db.from('group_tour_pickups').delete().eq('tour_id', tourId).in('id', ids)
    if (error) this.fail(error, 'GroupTourPickup')
  }

  async saveArea(websiteId: string, id: string | null, input: PickupAreaInput, slug: string, userId: string): Promise<string> {
    const row = { name: input.name, position: input.position, is_active: input.isActive, updated_by: userId }
    // The slug is the address of the web filter, so it stays when an area is renamed.
    const query = id
      ? this.db.from('pickup_areas').update(row).eq('id', id).eq('website_id', websiteId)
      : this.db.from('pickup_areas').insert({ ...row, slug, website_id: websiteId, created_by: userId })
    const { data, error } = await query.select('id').single()
    if (error) this.fail(error, 'PickupArea')
    return String((data as Row).id)
  }

  async savePlace(id: string | null, input: PickupPlaceInput, userId: string): Promise<string> {
    if (input.isDefault) {
      let clear = this.db.from('pickup_places').update({ is_default: false }).eq('area_id', input.areaId).eq('is_default', true)
      if (id) clear = clear.neq('id', id)
      const { error } = await clear
      if (error) this.fail(error, 'PickupPlace')
    }
    const row = { ...toPlaceRow(input), updated_by: userId }
    const query = id
      ? this.db.from('pickup_places').update(row).eq('id', id)
      : this.db.from('pickup_places').insert({ ...row, created_by: userId })
    const { data, error } = await query.select('id').single()
    if (error) this.fail(error, 'PickupPlace')
    return String((data as Row).id)
  }

  /** How many tours use each area / place (the catalogue page shows it before someone hides one). */
  async usage(websiteId: string): Promise<Record<string, number>> {
    const tours = new Map<string, Set<string>>()
    for (let from = 0; ; from += 1000) {
      const { data, error } = await this.db
        .from('group_tour_pickups')
        .select('tour_id, area_id, place_id, group_tours!inner(website_id, deleted_at)')
        .eq('group_tours.website_id', websiteId)
        .is('group_tours.deleted_at', null)
        .order('id')
        .range(from, from + 999)
      if (error) this.fail(error, 'GroupTourPickup')
      const rows = (data ?? []) as Row[]
      for (const row of rows) {
        for (const key of [row.area_id, row.place_id]) {
          if (key) tours.set(String(key), (tours.get(String(key)) ?? new Set<string>()).add(String(row.tour_id)))
        }
      }
      if (rows.length < 1000) break
    }
    return Object.fromEntries([...tours].map(([key, set]) => [key, set.size]))
  }

  async listCosts(pickupIds: string[]): Promise<PickupCost[]> {
    if (!pickupIds.length) return []
    const { data, error } = await this.db.from('group_tour_pickup_costs').select('pickup_id, delta_adult, delta_child, note').in('pickup_id', pickupIds)
    if (error) this.fail(error, 'GroupTourPickupCost')
    return ((data ?? []) as Row[]).map((row) => ({
      pickupId: String(row.pickup_id),
      deltaAdult: num(row.delta_adult),
      deltaChild: num(row.delta_child),
      note: text(row.note),
    }))
  }

  async saveCost(input: PickupCost, userId: string) {
    const { error } = await this.db.from('group_tour_pickup_costs').upsert(
      { pickup_id: input.pickupId, delta_adult: input.deltaAdult ?? null, delta_child: input.deltaChild ?? null, note: input.note ?? null, updated_by: userId },
      { onConflict: 'pickup_id' },
    )
    if (error) this.fail(error, 'GroupTourPickupCost')
  }
}
