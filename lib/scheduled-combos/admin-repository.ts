import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import { AppError } from '@/shared/errors/app-error'
import {
  comboFieldsSchema,
  departureRowSchema,
  importChangeSchema,
  importSummarySchema,
  type Availability,
  type Combo,
  type ComboDeparture,
  type ComboImport,
  type ComboInput,
  type DepartureRow,
  type ImportChange,
  type ImportSummary,
  type StaffCombo,
} from '@/lib/scheduled-combos/schema'

/**
 * Tables of migration 0057. Not in the generated database types, so rows are
 * parsed with the Zod schemas; a bad row is skipped instead of breaking the page.
 */
type Row = Record<string, unknown>

export const COMBO_PUBLIC_COLUMNS =
  'id, slug, name, summary, departure_city, destination, components, carrier, price_classes, age_bands, highlights, includes, excludes, notes, cancellation_policy, gallery, low_seat_threshold, booking_cutoff_days, seats_fresh_hours, seats_checked_at, is_featured, position, seo_title, seo_description, status'
const COMBO_STAFF_COLUMNS = `${COMBO_PUBLIC_COLUMNS}, website_id, supplier_id, source_match, internal_note`
export const DEPARTURE_COLUMNS =
  'id, combo_id, departure_date, return_date, outbound_code, outbound_time, return_code, return_time, prices, availability, is_open'
const IMPORT_LIST_COLUMNS = 'id, combo_id, source_kind, source_name, status, summary, applied_keys, created_at, applied_at'

const undef = <T>(v: T | null | undefined) => v ?? undefined

export function mapDeparture(row: Row): ComboDeparture | null {
  const seats = (Array.isArray(row.combo_departure_seats) ? row.combo_departure_seats[0] : row.combo_departure_seats) as { seats_left?: number | null } | null | undefined
  const parsed = departureRowSchema.safeParse({
    departureDate: row.departure_date,
    returnDate: row.return_date,
    outboundCode: row.outbound_code ?? '',
    outboundTime: undef(row.outbound_time),
    returnCode: row.return_code ?? '',
    returnTime: undef(row.return_time),
    prices: row.prices ?? {},
    seats: undef(seats?.seats_left),
  })
  return parsed.success ? { ...parsed.data, id: String(row.id), availability: row.availability as Availability, isOpen: row.is_open !== false } : null
}

export function mapCombo(row: Row, departures: ComboDeparture[]): Combo | null {
  const parsed = comboFieldsSchema.safeParse({
    slug: row.slug,
    name: row.name,
    summary: row.summary ?? '',
    departureCity: undef(row.departure_city),
    destination: row.destination,
    components: row.components,
    carrier: undef(row.carrier),
    priceClasses: row.price_classes,
    ageBands: row.age_bands,
    highlights: row.highlights,
    includes: row.includes,
    excludes: row.excludes,
    notes: row.notes,
    cancellationPolicy: row.cancellation_policy,
    gallery: row.gallery,
    lowSeatThreshold: row.low_seat_threshold,
    bookingCutoffDays: row.booking_cutoff_days,
    seatsFreshHours: row.seats_fresh_hours,
    isFeatured: row.is_featured,
    position: row.position,
    seoTitle: undef(row.seo_title),
    seoDescription: undef(row.seo_description),
    status: row.status,
  })
  if (!parsed.success) {
    console.error('[scheduled-combos] skipped an invalid combo', row.id, parsed.error.issues.slice(0, 3))
    return null
  }
  return { ...parsed.data, id: String(row.id), seatsCheckedAt: undef(row.seats_checked_at as string | null), departures }
}

/** PostgREST returns at most 1,000 rows per request: read page by page. */
export async function readAll(run: (from: number, to: number) => PromiseLike<{ data: unknown; error: PostgrestError | null }>): Promise<Row[]> {
  const rows: Row[] = []
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await run(from, from + 999)
    if (error) throw mapDatabaseError(error, 'Combo')
    rows.push(...((data ?? []) as Row[]))
    if (((data ?? []) as Row[]).length < 1000) break
  }
  return rows
}

function toComboRow(c: ComboInput) {
  return {
    slug: c.slug,
    name: c.name,
    summary: c.summary,
    departure_city: c.departureCity ?? null,
    destination: c.destination,
    components: c.components,
    carrier: c.carrier ?? null,
    price_classes: c.priceClasses,
    age_bands: c.ageBands,
    highlights: c.highlights,
    includes: c.includes,
    excludes: c.excludes,
    notes: c.notes,
    cancellation_policy: c.cancellationPolicy,
    gallery: c.gallery,
    low_seat_threshold: c.lowSeatThreshold,
    booking_cutoff_days: c.bookingCutoffDays,
    seats_fresh_hours: c.seatsFreshHours,
    is_featured: c.isFeatured,
    position: c.position,
    seo_title: c.seoTitle ?? null,
    seo_description: c.seoDescription ?? null,
    supplier_id: c.supplierId ?? null,
    source_match: c.sourceMatch ?? null,
    internal_note: c.internalNote ?? null,
    status: c.status,
  }
}

export class ComboAdminRepository {
  private readonly db: SupabaseClient
  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as SupabaseClient
  }

  /** false = migration 0057 is not on this database yet. */
  async ready(): Promise<boolean> {
    const { error } = await this.db.from('combos').select('id').limit(1)
    if (!error) return true
    if (error.code === '42P01' || error.code === 'PGRST205') return false
    throw mapDatabaseError(error, 'Combo')
  }

  private staff(row: Row, departures: ComboDeparture[]): (StaffCombo & { websiteId: string }) | null {
    const combo = mapCombo(row, departures)
    return combo && { ...combo, websiteId: String(row.website_id), supplierId: undef(row.supplier_id as string | null), sourceMatch: undef(row.source_match as string | null), internalNote: undef(row.internal_note as string | null) }
  }

  async departures(comboIds: string[], fromDate: string): Promise<Map<string, ComboDeparture[]>> {
    const map = new Map<string, ComboDeparture[]>(comboIds.map((id) => [id, []]))
    if (!comboIds.length) return map
    const rows = await readAll((from, to) =>
      this.db.from('combo_departures').select(`${DEPARTURE_COLUMNS}, combo_departure_seats(seats_left)`).in('combo_id', comboIds).gte('departure_date', fromDate).order('departure_date').order('id').range(from, to),
    )
    for (const row of rows) {
      const d = mapDeparture(row)
      if (d) map.get(String(row.combo_id))?.push(d)
    }
    return map
  }

  async list(websiteId: string, fromDate: string) {
    const { data, error } = await this.db.from('combos').select(COMBO_STAFF_COLUMNS).eq('website_id', websiteId).is('deleted_at', null).order('position').order('name')
    if (error) throw mapDatabaseError(error, 'Combo')
    const rows = (data ?? []) as unknown as Row[]
    const dates = await this.departures(rows.map((r) => String(r.id)), fromDate)
    return rows.flatMap((r) => this.staff(r, dates.get(String(r.id)) ?? []) ?? [])
  }

  async find(id: string, fromDate: string) {
    const { data, error } = await this.db.from('combos').select(COMBO_STAFF_COLUMNS).eq('id', id).is('deleted_at', null).maybeSingle()
    if (error) throw mapDatabaseError(error, 'Combo')
    if (!data) return null
    return this.staff(data as unknown as Row, (await this.departures([id], fromDate)).get(id) ?? [])
  }

  async create(websiteId: string, input: ComboInput, userId: string): Promise<string> {
    const { data, error } = await this.db.from('combos').insert({ ...toComboRow(input), website_id: websiteId, created_by: userId, updated_by: userId }).select('id').single()
    if (error?.code === '23505') throw AppError.conflict('Đường dẫn (slug) này đã có combo khác dùng')
    if (error) throw mapDatabaseError(error, 'Combo')
    return String((data as Row).id)
  }

  private async mustChange(query: PromiseLike<{ data: unknown; error: PostgrestError | null }>) {
    const { data, error } = await query
    if (error?.code === '23505') throw AppError.conflict('Dữ liệu này đã có (trùng đường dẫn, hoặc trùng ngày và chuyến bay)')
    if (error) throw mapDatabaseError(error, 'Combo')
    // RLS hides rows instead of raising: no row back = not allowed.
    if (!Array.isArray(data) || data.length === 0) throw AppError.forbidden('Không lưu được: bạn chưa có quyền với combo này.')
    return data as Row[]
  }

  async update(id: string, input: ComboInput, userId: string) {
    await this.mustChange(this.db.from('combos').update({ ...toComboRow(input), updated_by: userId }).eq('id', id).select('id'))
  }
  async softDelete(id: string, userId: string) {
    await this.mustChange(this.db.from('combos').update({ status: 'ARCHIVED', deleted_at: new Date().toISOString(), updated_by: userId }).eq('id', id).select('id'))
  }

  async saveDeparture(comboId: string, departureId: string | null, row: DepartureRow, isOpen: boolean) {
    const values = {
      combo_id: comboId,
      departure_date: row.departureDate,
      return_date: row.returnDate,
      outbound_code: row.outboundCode,
      outbound_time: row.outboundTime ?? null,
      return_code: row.returnCode,
      return_time: row.returnTime ?? null,
      prices: row.prices,
      is_open: isOpen,
    }
    const saved = await this.mustChange(
      departureId
        ? this.db.from('combo_departures').update(values).eq('id', departureId).eq('combo_id', comboId).select('id')
        : this.db.from('combo_departures').insert(values).select('id'),
    )
    await this.mustChange(
      this.db.from('combo_departure_seats').upsert({ departure_id: saved[0].id, seats_left: row.seats ?? null, updated_at: new Date().toISOString() }).select('departure_id'),
    )
  }

  async createImport(comboId: string, sourceName: string, changes: ImportChange[], summary: ImportSummary, userId: string): Promise<string> {
    const { data, error } = await this.db.from('combo_imports').insert({ combo_id: comboId, source_name: sourceName, changes, summary, created_by: userId }).select('id').single()
    if (error) throw mapDatabaseError(error, 'ComboImport')
    return String((data as Row).id)
  }

  async imports(comboId: string, limit = 10): Promise<Omit<ComboImport, 'changes'>[]> {
    const { data, error } = await this.db.from('combo_imports').select(IMPORT_LIST_COLUMNS).eq('combo_id', comboId).order('created_at', { ascending: false }).limit(limit)
    if (error) throw mapDatabaseError(error, 'ComboImport')
    return ((data ?? []) as unknown as Row[]).map(mapImport)
  }

  async findImport(id: string): Promise<ComboImport | null> {
    const { data, error } = await this.db.from('combo_imports').select(`${IMPORT_LIST_COLUMNS}, changes`).eq('id', id).maybeSingle()
    if (error) throw mapDatabaseError(error, 'ComboImport')
    if (!data) return null
    const row = data as unknown as Row
    return { ...mapImport(row), changes: importChangeSchema.array().parse(row.changes) }
  }

  /** One transaction in the database: every ticked change, or none. */
  async applyImport(id: string, keys: string[]): Promise<number> {
    const { data, error } = await this.db.rpc('apply_combo_import', { p_import: id, p_keys: keys })
    if (!error) return Number(data)
    if (error.code === '23514' && /^(Lần nhập|Đã có)/.test(error.message)) throw AppError.conflict(error.message)
    throw mapDatabaseError(error, 'ComboImport')
  }

  async discardImport(id: string) {
    await this.mustChange(this.db.from('combo_imports').update({ status: 'DISCARDED' }).eq('id', id).eq('status', 'PENDING').select('id'))
  }
}

function mapImport(row: Row): Omit<ComboImport, 'changes'> {
  return {
    id: String(row.id),
    comboId: String(row.combo_id),
    sourceName: String(row.source_name),
    fromSheet: row.source_kind === 'GOOGLE_SHEET',
    status: row.status as ComboImport['status'],
    createdAt: String(row.created_at),
    appliedAt: undef(row.applied_at as string | null),
    appliedCount: Array.isArray(row.applied_keys) ? row.applied_keys.length : undefined,
    summary: importSummarySchema.catch(() => importSummarySchema.parse({})).parse(row.summary),
  }
}
