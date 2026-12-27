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
  type ShowroomStatus,
} from '@/modules/showroom/schemas/showroom.schema'
import { parseHotelSpec, type PropertyType, type StarBasis } from '@/lib/showroom/hotel-spec'
import type { StarFilter, StatRow } from '@/lib/showroom/admin-filters'

/** What the admin list query needs (mục F). `null`/absent = no restriction; an empty array = nothing matches. */
export interface ShowroomAdminQuery {
  status?: ShowroomStatus
  propertyType?: PropertyType
  stars?: StarFilter
  supplierId?: string
  areaIds?: string[]
  onlyIds?: string[]
  words: { name: string; slug: string; areaIds: string[] }[]
  page: number
  pageSize: number
}

/** One row of the admin table. */
export interface ShowroomAdminRow {
  id: string
  areaId: string
  slug: string
  name: string
  classLabel?: string
  status: ShowroomStatus
  verificationNote?: string
  photoCount: number
  coverSrc?: string
  updatedAt?: string
  propertyType?: PropertyType
  starRating?: number
  starBasis?: StarBasis
  supplierId?: string
  internalCode?: string
}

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
const LEGACY_PUBLIC_COLUMNS =
  'id, kind, area_id, slug, name, tagline, summary, description, class_label, facts, amenities, room_types, itinerary, location, gallery, sources, is_featured, position, status, seo_title, seo_description, updated_at'
/** Thẻ thông số (migration 0054): granted to anon. supplier_id / internal_code are NOT (staff only). */
const PUBLIC_ITEM_COLUMNS = `${LEGACY_PUBLIC_COLUMNS}, property_type, star_rating, star_basis, spec`
const LEGACY_STAFF_COLUMNS = `${LEGACY_PUBLIC_COLUMNS}, verification_note`
const STAFF_ITEM_COLUMNS = `${PUBLIC_ITEM_COLUMNS}, verification_note, supplier_id, internal_code`

/** 42703 = column does not exist; PGRST204 = not in the schema cache: SQL 0054 not run on this database. */
export function isMissingSpecColumn(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false
  return error.code === '42703' || error.code === 'PGRST204' || /property_type|star_rating|star_basis|internal_code|supplier_id|\bspec\b/.test(error.message ?? '') && /does not exist|schema cache/i.test(error.message ?? '')
}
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
    propertyType: orUndefined(row.property_type),
    starRating: orUndefined(row.star_rating),
    starBasis: orUndefined(row.star_basis),
    spec: parseHotelSpec(row.spec),
    supplierId: orUndefined(row.supplier_id),
    internalCode: orUndefined(row.internal_code),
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

export interface ItemWriteOptions {
  /** The person may set supplier_id / internal_code (supplier.read, DB guard in policies/0036). */
  supplier: boolean
}

function toItemRow(input: ShowroomItemInput, options: ItemWriteOptions) {
  const hotel =
    input.kind === 'HOTEL'
      ? {
          property_type: input.propertyType ?? null,
          star_rating: input.starRating ?? null,
          star_basis: input.starBasis ?? null,
          spec: input.spec,
        }
      : {}
  const supplier = options.supplier && input.kind === 'HOTEL' ? { supplier_id: input.supplierId ?? null, internal_code: input.internalCode ?? null } : {}
  return {
    ...hotel,
    ...supplier,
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

  /**
   * Runs a select with the 0054 columns, and again without them when that
   * SQL is not on this database yet (the page keeps working, minus the spec).
   */
  private async selectItems(
    columns: string,
    legacyColumns: string,
    build: (select: string) => PromiseLike<{ data: unknown; error: PostgrestError | null; count?: number | null }>,
  ) {
    const first = await build(columns)
    if (!isMissingSpecColumn(first.error)) return first
    return build(legacyColumns)
  }

  /** Public site: published items + active areas for one website. RLS already hides the rest. */
  async listPublished(websiteId: string, kind: ShowroomKind) {
    const [items, areas] = await Promise.all([
      this.selectItems(PUBLIC_ITEM_COLUMNS, LEGACY_PUBLIC_COLUMNS, (columns) =>
        this.db
          .from('showroom_items')
          .select(columns)
          .eq('website_id', websiteId)
          .eq('kind', kind)
          .eq('status', 'PUBLISHED')
          .is('deleted_at', null)
          .order('position'),
      ),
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
    const { data, error } = await this.selectItems(STAFF_ITEM_COLUMNS, LEGACY_STAFF_COLUMNS, (columns) =>
      this.db.from('showroom_items').select(columns).eq('website_id', websiteId).eq('kind', kind).is('deleted_at', null).order('position'),
    )
    if (error) this.fail(error, 'ShowroomItem')
    return compact((data as Row[]).map(mapItemRow))
  }

  /**
   * Admin list cards (mục F): one light row per item. `gallery->N` reads a
   * single entry of the photo list, so "has at least MIN_PHOTOS photos" is
   * known without loading every gallery.
   */
  async listAdminStats(websiteId: string, kind: ShowroomKind, minPhotos: number): Promise<StatRow[]> {
    const nth = `enough:gallery->${Math.max(0, minPhotos - 1)}`
    const { data, error } = await this.selectItems(`id, status, star_rating, star_basis, ${nth}`, `id, status, ${nth}`, (columns) =>
      this.db.from('showroom_items').select(columns).eq('website_id', websiteId).eq('kind', kind).is('deleted_at', null),
    )
    if (error) this.fail(error, 'ShowroomItem')
    return (data as Row[]).map((row) => ({
      id: String(row.id),
      status: row.status as StatRow['status'],
      starRating: (row.star_rating as number | null | undefined) ?? null,
      starBasis: (row.star_basis as string | null | undefined) ?? null,
      hasEnoughPhotos: row.enough != null,
    }))
  }

  /** Number of (not deleted) items of one kind, for the tab badges. */
  async countItems(websiteId: string, kind: ShowroomKind) {
    const { count, error } = await this.db
      .from('showroom_items')
      .select('id', { count: 'exact', head: true })
      .eq('website_id', websiteId)
      .eq('kind', kind)
      .is('deleted_at', null)
    if (error) this.fail(error, 'ShowroomItem')
    return count ?? 0
  }

  /** Admin table: filtered in the database, one page at a time, only the columns the table shows. */
  async listAdminPage(websiteId: string, kind: ShowroomKind, query: ShowroomAdminQuery): Promise<{ rows: ShowroomAdminRow[]; total: number }> {
    if (query.onlyIds?.length === 0 || query.areaIds?.length === 0) return { rows: [], total: 0 }
    const legacy = 'id, area_id, slug, name, class_label, status, verification_note, gallery, updated_at'
    const result = await this.selectItems(`${legacy}, property_type, star_rating, star_basis, supplier_id, internal_code`, legacy, (columns) => {
      let builder = this.db
        .from('showroom_items')
        .select(columns, { count: 'exact' })
        .eq('website_id', websiteId)
        .eq('kind', kind)
        .is('deleted_at', null)
      if (query.status) builder = builder.eq('status', query.status)
      if (query.areaIds) builder = builder.in('area_id', query.areaIds)
      if (query.onlyIds) builder = builder.in('id', query.onlyIds)
      if (query.propertyType) builder = builder.eq('property_type', query.propertyType)
      if (query.supplierId) builder = builder.eq('supplier_id', query.supplierId)
      if (query.stars === 'chua') builder = builder.or('star_rating.is.null,star_basis.eq.UNVERIFIED')
      else if (query.stars) {
        builder = query.stars === '1-2' ? builder.lte('star_rating', 2) : builder.eq('star_rating', Number(query.stars))
        builder = builder.or('star_basis.is.null,star_basis.neq.UNVERIFIED')
      }
      for (const word of query.words) {
        const parts = [`name.ilike."*${word.name}*"`]
        if (word.slug) parts.push(`slug.ilike."*${word.slug}*"`)
        if (word.areaIds.length) parts.push(`area_id.in.(${word.areaIds.join(',')})`)
        builder = builder.or(parts.join(','))
      }
      const from = (query.page - 1) * query.pageSize
      return builder.order('position').order('name').range(from, from + query.pageSize - 1)
    })
    // A page past the end is an error to PostgREST, not an empty list. The caller goes to the last page from the total.
    if (result.error?.code === 'PGRST103' && query.page > 1) {
      const { total } = await this.listAdminPage(websiteId, kind, { ...query, page: 1 })
      return { rows: [], total }
    }
    if (result.error) this.fail(result.error, 'ShowroomItem')
    const rows = (result.data as Row[]).map((row): ShowroomAdminRow => {
      const gallery = Array.isArray(row.gallery) ? (row.gallery as { src?: unknown }[]) : []
      const cover = gallery.find((photo) => typeof photo?.src === 'string')
      return {
        id: String(row.id),
        areaId: String(row.area_id),
        slug: String(row.slug),
        name: String(row.name),
        classLabel: (row.class_label as string | null) ?? undefined,
        status: row.status as ShowroomAdminRow['status'],
        verificationNote: (row.verification_note as string | null) ?? undefined,
        photoCount: gallery.length,
        coverSrc: cover ? String(cover.src) : undefined,
        updatedAt: (row.updated_at as string | null) ?? undefined,
        propertyType: (row.property_type as ShowroomAdminRow['propertyType']) ?? undefined,
        starRating: (row.star_rating as number | null) ?? undefined,
        starBasis: (row.star_basis as ShowroomAdminRow['starBasis']) ?? undefined,
        supplierId: (row.supplier_id as string | null) ?? undefined,
        internalCode: (row.internal_code as string | null) ?? undefined,
      }
    })
    return { rows, total: result.count ?? rows.length }
  }

  async listAreas(websiteId: string, kind?: ShowroomKind) {
    let query = this.db.from('showroom_areas').select(AREA_COLUMNS).eq('website_id', websiteId).order('position')
    if (kind) query = query.eq('kind', kind)
    const { data, error } = await query
    if (error) this.fail(error, 'ShowroomArea')
    return compact((data as Row[]).map(mapAreaRow))
  }

  async findById(id: string) {
    const { data, error } = await this.selectItems(`${STAFF_ITEM_COLUMNS}, website_id`, `${LEGACY_STAFF_COLUMNS}, website_id`, (columns) =>
      this.db.from('showroom_items').select(columns).eq('id', id).is('deleted_at', null).maybeSingle(),
    )
    if (error) this.fail(error, 'ShowroomItem')
    if (!data) return null
    const item = mapItemRow(data as Row)
    return item ? { ...item, websiteId: (data as Row).website_id as string } : null
  }

  private failWrite(error: PostgrestError): never {
    if (isMissingSpecColumn(error)) {
      throw new Error('Cơ sở dữ liệu chưa có thẻ thông số khách sạn (chưa chạy SQL 0054). Báo quản trị viên.')
    }
    this.fail(error, 'ShowroomItem')
  }

  async create(input: ShowroomItemInput, userId: string, options: ItemWriteOptions) {
    const { data, error } = await this.db
      .from('showroom_items')
      .insert({ ...toItemRow(input, options), created_by: userId, updated_by: userId })
      .select('id')
      .single()
    if (error) this.failWrite(error)
    return (data as Row).id as string
  }

  async update(id: string, input: ShowroomItemInput, userId: string, options: ItemWriteOptions) {
    const { error } = await this.db
      .from('showroom_items')
      .update({ ...toItemRow(input, options), updated_by: userId })
      .eq('id', id)
    if (error) this.failWrite(error)
  }

  /** Ký hiệu of a supplier on this website, or null. */
  async supplierCode(websiteId: string, supplierId: string) {
    const { data, error } = await this.db.from('suppliers').select('code').eq('id', supplierId).eq('website_id', websiteId).maybeSingle()
    if (error) this.fail(error, 'Supplier')
    return ((data as Row | null)?.code as string | undefined) ?? null
  }

  /** Internal codes already used with this prefix (deleted items included: a code is never reused). */
  async usedInternalCodes(websiteId: string, prefix: string) {
    const { data, error } = await this.db
      .from('showroom_items')
      .select('internal_code')
      .eq('website_id', websiteId)
      .like('internal_code', `${prefix}%`)
    if (error) this.fail(error, 'ShowroomItem')
    return ((data as Row[] | null) ?? []).map((row) => row.internal_code as string)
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
