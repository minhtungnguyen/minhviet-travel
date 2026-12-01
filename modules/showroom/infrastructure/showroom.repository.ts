import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import {
  showroomAreaSchema,
  showroomItemSchema,
  type ShowroomArea,
  type ShowroomAreaInput,
  type ShowroomAreaUpdate,
  type ShowroomItem,
  type ShowroomItemInput,
  type ShowroomKind,
} from '@/modules/showroom/schemas/showroom.schema'

/**
 * `showroom_items` / `showroom_areas` (database/migrations/0022_showroom.sql)
 * are not in `shared/supabase/database.types.ts` yet: that file is
 * generated from the live dev schema and must not be hand-edited. Until
 * the migration is applied and types are regenerated, this repository
 * talks to the tables through an untyped client and parses every row with
 * the Zod schemas instead, which is the stricter check anyway.
 */
type UntypedClient = SupabaseClient

/** Public columns only: `verification_note` is not granted to anon. */
const PUBLIC_ITEM_COLUMNS =
  'id, kind, area_id, slug, name, tagline, summary, description, class_label, facts, amenities, room_types, itinerary, location, gallery, sources, is_featured, position, status, seo_title, seo_description, updated_at'
const STAFF_ITEM_COLUMNS = `${PUBLIC_ITEM_COLUMNS}, verification_note`
const AREA_COLUMNS = 'id, kind, slug, name, region, description, cover_image, position'

type Row = Record<string, unknown>

const orUndefined = <T>(value: T | null | undefined) => (value === null ? undefined : value)

export function mapItemRow(row: Row): ShowroomItem | null {
  const parsed = showroomItemSchema.safeParse({
    id: row.id,
    kind: row.kind,
    areaId: row.area_id,
    slug: row.slug,
    name: row.name,
    tagline: orUndefined(row.tagline),
    summary: row.summary,
    description: orUndefined(row.description),
    classLabel: orUndefined(row.class_label),
    facts: row.facts ?? [],
    amenities: row.amenities ?? [],
    roomTypes: row.room_types ?? [],
    itinerary: row.itinerary ?? [],
    location: row.location ?? {},
    gallery: row.gallery ?? [],
    sources: row.sources ?? [],
    verificationNote: orUndefined(row.verification_note),
    isFeatured: row.is_featured ?? false,
    position: row.position ?? 0,
    status: row.status,
    seoTitle: orUndefined(row.seo_title),
    seoDescription: orUndefined(row.seo_description),
    updatedAt: orUndefined(row.updated_at),
  })
  if (!parsed.success) {
    console.error('[showroom] skipped an invalid item row', row.id, parsed.error.issues.slice(0, 3))
    return null
  }
  return parsed.data
}

export function mapAreaRow(row: Row): ShowroomArea | null {
  const parsed = showroomAreaSchema.safeParse({
    id: row.id,
    kind: row.kind,
    slug: row.slug,
    name: row.name,
    region: orUndefined(row.region),
    description: orUndefined(row.description),
    coverImage: orUndefined(row.cover_image),
    position: row.position ?? 0,
  })
  return parsed.success ? parsed.data : null
}

function toItemRow(input: ShowroomItemInput) {
  return {
    website_id: input.websiteId,
    kind: input.kind,
    area_id: input.areaId,
    slug: input.slug,
    name: input.name,
    tagline: input.tagline ?? null,
    summary: input.summary,
    description: input.description ?? null,
    class_label: input.classLabel ?? null,
    facts: input.facts,
    amenities: input.amenities,
    room_types: input.roomTypes,
    itinerary: input.itinerary,
    location: input.location,
    gallery: input.gallery,
    sources: input.sources,
    verification_note: input.verificationNote ?? null,
    is_featured: input.isFeatured,
    position: input.position,
    status: input.status,
    seo_title: input.seoTitle ?? null,
    seo_description: input.seoDescription ?? null,
  }
}

const compact = <T>(rows: (T | null)[]) => rows.filter((row): row is T => row !== null)

export class ShowroomRepository {
  private readonly db: UntypedClient

  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as UntypedClient
  }

  private fail(error: PostgrestError, context: string): never {
    throw mapDatabaseError(error, context)
  }

  /** Public site: published items + active areas for one website. RLS already hides the rest. */
  async listPublished(websiteId: string, kind: ShowroomKind) {
    const [items, areas] = await Promise.all([
      this.db
        .from('showroom_items')
        .select(PUBLIC_ITEM_COLUMNS)
        .eq('website_id', websiteId)
        .eq('kind', kind)
        .eq('status', 'PUBLISHED')
        .is('deleted_at', null)
        .order('position'),
      this.db
        .from('showroom_areas')
        .select(AREA_COLUMNS)
        .eq('website_id', websiteId)
        .eq('kind', kind)
        .eq('status', 'ACTIVE')
        .order('position'),
    ])
    if (items.error) this.fail(items.error, 'ShowroomItem')
    if (areas.error) this.fail(areas.error, 'ShowroomArea')
    return {
      items: compact((items.data as Row[]).map(mapItemRow)),
      areas: compact((areas.data as Row[]).map(mapAreaRow)),
    }
  }

  async listAll(websiteId: string, kind: ShowroomKind) {
    const { data, error } = await this.db
      .from('showroom_items')
      .select(STAFF_ITEM_COLUMNS)
      .eq('website_id', websiteId)
      .eq('kind', kind)
      .is('deleted_at', null)
      .order('position')
    if (error) this.fail(error, 'ShowroomItem')
    return compact((data as Row[]).map(mapItemRow))
  }

  async listAreas(websiteId: string, kind?: ShowroomKind) {
    let query = this.db.from('showroom_areas').select(AREA_COLUMNS).eq('website_id', websiteId).order('position')
    if (kind) query = query.eq('kind', kind)
    const { data, error } = await query
    if (error) this.fail(error, 'ShowroomArea')
    return compact((data as Row[]).map(mapAreaRow))
  }

  async findById(id: string) {
    const { data, error } = await this.db
      .from('showroom_items')
      .select(`${STAFF_ITEM_COLUMNS}, website_id`)
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle()
    if (error) this.fail(error, 'ShowroomItem')
    if (!data) return null
    const item = mapItemRow(data as Row)
    return item ? { ...item, websiteId: (data as Row).website_id as string } : null
  }

  async create(input: ShowroomItemInput, userId: string) {
    const { data, error } = await this.db
      .from('showroom_items')
      .insert({ ...toItemRow(input), created_by: userId, updated_by: userId })
      .select('id')
      .single()
    if (error) this.fail(error, 'ShowroomItem')
    return (data as Row).id as string
  }

  async update(id: string, input: ShowroomItemInput, userId: string) {
    const { error } = await this.db
      .from('showroom_items')
      .update({ ...toItemRow(input), updated_by: userId })
      .eq('id', id)
    if (error) this.fail(error, 'ShowroomItem')
  }

  async softDelete(id: string, userId: string) {
    const { error } = await this.db
      .from('showroom_items')
      .update({ deleted_at: new Date().toISOString(), status: 'ARCHIVED', updated_by: userId })
      .eq('id', id)
    if (error) this.fail(error, 'ShowroomItem')
  }

  async createArea(input: ShowroomAreaInput) {
    const { data, error } = await this.db
      .from('showroom_areas')
      .insert({
        website_id: input.websiteId,
        kind: input.kind,
        slug: input.slug,
        name: input.name,
        region: input.region ?? null,
        description: input.description ?? null,
        cover_image: input.coverImage ?? null,
        position: input.position,
      })
      .select('id')
      .single()
    if (error) this.fail(error, 'ShowroomArea')
    return (data as Row).id as string
  }

  /** Returns false when no area with this id exists on that website. */
  async updateArea(id: string, input: ShowroomAreaUpdate) {
    const { data, error } = await this.db
      .from('showroom_areas')
      .update({
        name: input.name,
        region: input.region ?? null,
        description: input.description ?? null,
        cover_image: input.coverImage ?? null,
        position: input.position,
      })
      .eq('id', id)
      .eq('website_id', input.websiteId)
      .select('id')
    if (error) this.fail(error, 'ShowroomArea')
    return ((data as Row[] | null) ?? []).length > 0
  }
}
