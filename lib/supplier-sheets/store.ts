import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import { AppError } from '@/shared/errors/app-error'
import { programChangesSchema, type SourceType, sheetProgramsSchema, type PriceSheet, type ProgramChange, type SheetChangeRow, type SheetProgram } from '@/lib/supplier-sheets/model'
import { mapCostRow } from '@/lib/group-tour-costs/repository'
import type { GroupTourCost } from '@/lib/group-tour-costs/schema'
import type { Kept, ReviewTour } from '@/lib/supplier-sheets/review'
import type { SheetRowRef, TourSeats, TourSheetLink } from '@/lib/supplier-sheets/seats'
import { DEPARTURE_COLUMNS, mapDepartureRow } from '@/modules/group-tours/infrastructure/group-tour.repository'
import { forgetBefore, stepOf, type RunningOut, type SentReminder, type WebTour } from '@/lib/supplier-sheets/reminders'

type Row = Record<string, unknown>
const COLUMNS = 'id, website_id, supplier_id, category_key, label, sheet_id, tabs, skipped_tabs, enabled, remind_days, programs, checked_at, changed_at, created_at, error, alerted_at'
/** Before migration 0084 every source is a table. */
const COLUMN_SETS = [`${COLUMNS}, source_type`, COLUMNS]
/** Migration 0071 is not on this database yet. */
const missing = (e: PostgrestError | null) => e?.code === '42P01' || e?.code === 'PGRST205'
/** Migration 0073 is not there yet. */
const missingColumn = (e: PostgrestError | null) => e?.code === '42703' || e?.code === 'PGRST204'
const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined)

const toSheet = (r: Row): PriceSheet => ({
  id: String(r.id),
  websiteId: String(r.website_id),
  supplierId: String(r.supplier_id),
  categoryKey: String(r.category_key),
  label: text(r.label),
  sheetId: String(r.sheet_id),
  sourceType: r.source_type === 'DOC' ? 'DOC' : 'SHEET',
  tabs: (r.tabs as string[] | null) ?? [],
  skippedTabs: (r.skipped_tabs as string[] | null) ?? [],
  enabled: r.enabled === true,
  remindDays: Number(r.remind_days),
  programs: r.programs ? sheetProgramsSchema.catch([]).parse(r.programs) : undefined,
  checkedAt: text(r.checked_at),
  changedAt: text(r.changed_at),
  createdAt: text(r.created_at),
  error: text(r.error),
  alertedAt: text(r.alerted_at),
})

const toChange = (r: Row): SheetChangeRow => ({ id: String(r.id), priceSheetId: String(r.price_sheet_id), foundAt: String(r.found_at), changes: programChangesSchema.catch([]).parse(r.changes), notifiedAt: text(r.notified_at) })

const LINK_COLUMNS = 'tour_id, price_sheet_id, program_key, program_tab, program_name'
const toLink = (r: Row): TourSheetLink => ({
  tourId: String(r.tour_id),
  priceSheetId: String(r.price_sheet_id),
  programKey: String(r.program_key),
  programTab: text(r.program_tab),
  programName: String(r.program_name),
  also: ((r.also ?? []) as { key: string; tab?: string; name: string }[]).map((a): SheetRowRef => ({ programKey: a.key, programTab: a.tab, programName: a.name })),
})

/** A tour of this supplier that dates of a row can be added to. */
export type DatesTarget = { id: string; name: string; status: 'DRAFT' | 'PUBLISHED'; days: number; dates: string[] }

export type PriceSheetConfig = Pick<PriceSheet, 'categoryKey' | 'label' | 'sheetId' | 'skippedTabs' | 'enabled' | 'remindDays'> & { sourceType: SourceType }

export type LinkedTour = ReviewTour & { id: string; published: boolean; link: TourSheetLink; kept: Kept; costs: GroupTourCost[] }

/** Session client: RLS of policies/0051. Admin client: the daily reading. */
export class PriceSheetStore {
  private readonly db: SupabaseClient
  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as SupabaseClient
  }

  /** null = migration 0071 is not on this database yet. */
  async list(where: { websiteId: string } | { supplierId: string }): Promise<PriceSheet[] | null> {
    const [column, value] = 'websiteId' in where ? ['website_id', where.websiteId] : ['supplier_id', where.supplierId]
    const read = (columns: string) => this.db.from('supplier_price_sheets').select(columns).eq(column, value).order('created_at')
    let { data, error } = await read(COLUMN_SETS[0])
    if (missingColumn(error)) ({ data, error } = await read(COLUMN_SETS[1]))
    if (missing(error)) return null
    if (error) throw mapDatabaseError(error, 'PriceSheet')
    return ((data ?? []) as unknown as Row[]).map(toSheet)
  }

  async byId(id: string): Promise<PriceSheet | undefined> {
    const read = (columns: string) => this.db.from('supplier_price_sheets').select(columns).eq('id', id).maybeSingle()
    let { data, error } = await read(COLUMN_SETS[0])
    if (missingColumn(error)) ({ data, error } = await read(COLUMN_SETS[1]))
    if (error) throw mapDatabaseError(error, 'PriceSheet')
    return data ? toSheet(data as unknown as Row) : undefined
  }

  async save(websiteId: string, supplierId: string, id: string | null, c: PriceSheetConfig): Promise<string> {
    const values = { category_key: c.categoryKey, label: c.label ?? null, sheet_id: c.sheetId, skipped_tabs: c.skippedTabs, enabled: c.enabled, remind_days: c.remindDays }
    const write = (row: Row) =>
      (id
        ? this.db.from('supplier_price_sheets').update(row).eq('id', id).eq('supplier_id', supplierId)
        : this.db.from('supplier_price_sheets').insert({ ...row, website_id: websiteId, supplier_id: supplierId })
      ).select('id')
    let { data, error } = await write({ ...values, source_type: c.sourceType })
    if (missingColumn(error)) {
      if (c.sourceType === 'DOC') throw AppError.validation('Chưa đọc được danh sách Google Tài liệu: cần chạy SQL 0084 trên database.')
      ;({ data, error } = await write(values))
    }
    if (error?.code === '23505') throw AppError.validation('Link này đã có trong hồ sơ nhà cung cấp.')
    if (error) throw mapDatabaseError(error, 'PriceSheet')
    const saved = (data as Row[] | null)?.[0]
    if (!saved) throw AppError.forbidden('Không lưu được: bạn chưa có quyền sửa giá vốn.')
    return String(saved.id)
  }

  async history(sheetIds: string[], limit = 10): Promise<SheetChangeRow[]> {
    if (!sheetIds.length) return []
    const { data, error } = await this.db.from('supplier_price_sheet_changes').select('id, price_sheet_id, found_at, changes, notified_at').in('price_sheet_id', sheetIds).order('found_at', { ascending: false }).limit(limit)
    if (error) throw mapDatabaseError(error, 'PriceSheet')
    return ((data ?? []) as Row[]).map(toChange)
  }

  /** null = migration 0072 is not on this database yet. */
  async tourLinks(where: { sheetIds: string[] } | { tourId: string }): Promise<TourSheetLink[] | null> {
    const read = (columns: string) => {
      const query = this.db.from('group_tour_sheet_links').select(columns)
      return 'tourId' in where ? query.eq('tour_id', where.tourId) : query.in('price_sheet_id', where.sheetIds)
    }
    let { data, error } = await read(`${LINK_COLUMNS}, also`)
    // Migration 0083 is not there yet: one row per tour, as before.
    if (missingColumn(error)) ({ data, error } = await read(LINK_COLUMNS))
    if (missing(error)) return null
    if (error) throw mapDatabaseError(error, 'PriceSheet')
    return ((data ?? []) as unknown as Row[]).map(toLink)
  }

  /** The row a tour follows, with the other rows of the same table in `also`; null ends it. RLS + guard of policies/0052 check the person and the supplier. */
  async linkTour(tourId: string, link: Omit<TourSheetLink, 'tourId'> | null) {
    const table = this.db.from('group_tour_sheet_links')
    const values = link && { tour_id: tourId, price_sheet_id: link.priceSheetId, program_key: link.programKey, program_tab: link.programTab ?? null, program_name: link.programName }
    const also = (link?.also ?? []).map((a) => ({ key: a.programKey, tab: a.programTab, name: a.programName }))
    let { error } = values ? await table.upsert({ ...values, also }, { onConflict: 'tour_id' }) : await table.delete().eq('tour_id', tourId)
    if (values && missingColumn(error)) {
      if (also.length) throw AppError.validation('Chưa nối được nhiều dòng cho một tour: cần chạy SQL 0083 trên database.')
      ;({ error } = await table.upsert(values, { onConflict: 'tour_id' }))
    }
    if (error) throw mapDatabaseError(error, 'PriceSheet')
  }

  /** Dates and seats the supplier gave for one tour. Empty before migration 0072. */
  async tourSeats(tourId: string, today: string): Promise<TourSeats[]> {
    const { data, error } = await this.db.from('group_tour_seats').select('departure_date, status, seats_total, seats_left, source_text, checked_at').eq('tour_id', tourId).gte('departure_date', today).order('departure_date')
    if (missing(error)) return []
    if (error) throw mapDatabaseError(error, 'GroupTour')
    return ((data ?? []) as Row[]).map((r) => ({ date: String(r.departure_date), status: (r.status as TourSeats['status'] | null) ?? undefined, total: (r.seats_total as number | null) ?? undefined, left: (r.seats_left as number | null) ?? undefined, text: String(r.source_text), checkedAt: String(r.checked_at) }))
  }

  /**
   * Tours that follow a programme, with all their dates: every published one, or
   * one by id, also while it is a draft. Tours that
   * run every day or price by hotel class have no price per date to compare.
   * null = migration 0072 or 0073 is not on this database yet.
   */
  async linkedTours(where: { websiteId: string } | { tourId: string }): Promise<LinkedTour[] | null> {
    const read = (columns: string) => {
      const query = this.db
        .from('group_tour_sheet_links')
        .select(`${columns}, kept, group_tours!inner(id, name, status, child_percent, infant_percent, recurrence, price_options, group_tour_departures(${DEPARTURE_COLUMNS}))`)
        .is('group_tours.deleted_at', null)
      return 'tourId' in where ? query.eq('tour_id', where.tourId).in('group_tours.status', ['DRAFT', 'PUBLISHED']) : query.eq('group_tours.website_id', where.websiteId).eq('group_tours.status', 'PUBLISHED')
    }
    let { data, error } = await read(`${LINK_COLUMNS}, also`)
    if (missingColumn(error)) ({ data, error } = await read(LINK_COLUMNS))
    if (missing(error) || missingColumn(error)) return null
    if (error) throw mapDatabaseError(error, 'PriceSheet')
    const linked = (data ?? []) as unknown as Row[]
    const ids = linked.map((r) => String(r.tour_id))
    const saved = ids.length ? await this.db.from('group_tour_costs').select('*').in('tour_id', ids) : { data: [], error: null }
    if (saved.error) throw mapDatabaseError(saved.error, 'GroupTourCost')
    const costs = ((saved.data ?? []) as Row[]).map(mapCostRow)
    return linked.flatMap((r) => {
      const t = r.group_tours as Row
      if (t.recurrence || (t.price_options as unknown[] | null)?.length) return []
      return [{
        id: String(t.id),
        name: String(t.name),
        published: t.status === 'PUBLISHED',
        childPercent: t.child_percent == null ? undefined : Number(t.child_percent),
        infantPercent: t.infant_percent == null ? undefined : Number(t.infant_percent),
        departures: (t.group_tour_departures as Row[]).flatMap((d) => mapDepartureRow(d) ?? []),
        kept: (r.kept ?? {}) as Kept,
        costs: costs.filter((c) => c.tourId === String(t.id)),
        link: toLink(r),
      }]
    })
  }

  async saveKept(tourId: string, kept: Kept) {
    const { data, error } = await this.db.from('group_tour_sheet_links').update({ kept }).eq('tour_id', tourId).select('tour_id')
    if (error) throw mapDatabaseError(error, 'PriceSheet')
    if (!data?.length) throw AppError.forbidden('Không lưu được: bạn chưa có quyền sửa giá vốn.')
  }

  /** Tours of one supplier that customers can see, for linking them to a programme. */
  async supplierTours(supplierId: string, today: string): Promise<{ id: string; name: string; dates: string[] }[]> {
    const { data, error } = await this.db.from('group_tours').select('id, name, group_tour_departures(departure_date)').eq('supplier_id', supplierId).eq('status', 'PUBLISHED').is('deleted_at', null).gte('group_tour_departures.departure_date', today).order('name').limit(1000)
    if (error) throw mapDatabaseError(error, 'GroupTour')
    return ((data ?? []) as Row[]).map((r) => ({ id: String(r.id), name: String(r.name), dates: (r.group_tour_departures as { departure_date: string }[]).map((d) => d.departure_date) }))
  }

  /** Tours with a price per date, drafts too: the ones that take dates from a row. */
  async datesTargets(supplierId: string, today: string): Promise<DatesTarget[]> {
    const { data, error } = await this.db.from('group_tours').select('id, name, status, duration_days, recurrence, price_options, group_tour_departures(departure_date)').eq('supplier_id', supplierId).in('status', ['DRAFT', 'PUBLISHED']).is('deleted_at', null).gte('group_tour_departures.departure_date', today).order('name').limit(1000)
    if (error) throw mapDatabaseError(error, 'GroupTour')
    return ((data ?? []) as Row[]).flatMap((r) =>
      r.recurrence || (r.price_options as unknown[] | null)?.length ? [] : [{ id: String(r.id), name: String(r.name), status: r.status as DatesTarget['status'], days: Number(r.duration_days), dates: (r.group_tour_departures as { departure_date: string }[]).map((d) => d.departure_date) }],
    )
  }

  // Admin client only from here on -------------------------------------------------

  /** The change is written before the new reading: a crash in between repeats news, never loses it. */
  async saveReading(sheet: PriceSheet, programs: SheetProgram[], changes: ProgramChange[], tabs: string[], at: string) {
    if (changes.length) {
      const { error } = await this.db.from('supplier_price_sheet_changes').insert({ website_id: sheet.websiteId, price_sheet_id: sheet.id, changes, found_at: at })
      if (error) throw mapDatabaseError(error, 'PriceSheet')
    }
    await this.patch(sheet, { programs, tabs, checked_at: at, error: null, alerted_at: null, ...(changes.length ? { changed_at: at } : {}) })
  }

  /** Makes the kept seats of one tour exactly `rows`. */
  async saveSeats(tourId: string, rows: TourSeats[]) {
    if (rows.length) {
      const { error } = await this.db.from('group_tour_seats').upsert(rows.map((r) => ({ tour_id: tourId, departure_date: r.date, status: r.status ?? null, seats_total: r.total ?? null, seats_left: r.left ?? null, source_text: r.text, checked_at: r.checkedAt })), { onConflict: 'tour_id,departure_date' })
      if (error) throw mapDatabaseError(error, 'GroupTour')
    }
    let old = this.db.from('group_tour_seats').delete().eq('tour_id', tourId)
    if (rows.length) old = old.not('departure_date', 'in', `(${rows.map((r) => r.date).join(',')})`)
    const { error } = await old
    if (error) throw mapDatabaseError(error, 'GroupTour')
  }

  async saveChecked(sheet: PriceSheet, at: string) {
    await this.patch(sheet, { checked_at: at, error: null, alerted_at: null })
  }

  async saveError(sheet: PriceSheet, message: string, alertedAt?: string) {
    await this.patch(sheet, { error: message.slice(0, 500), ...(alertedAt ? { alerted_at: alertedAt } : {}) })
  }

  /** Same sheet_id as when it was read: a link changed meanwhile keeps its own fresh start. */
  private async patch(sheet: PriceSheet, values: Row) {
    const { error } = await this.db.from('supplier_price_sheets').update(values).eq('id', sheet.id).eq('sheet_id', sheet.sheetId)
    if (error) throw mapDatabaseError(error, 'PriceSheet')
  }

  async unsent(websiteId: string, since: string): Promise<SheetChangeRow[]> {
    const { data, error } = await this.db.from('supplier_price_sheet_changes').select('id, price_sheet_id, found_at, changes, notified_at').eq('website_id', websiteId).is('notified_at', null).gte('found_at', since).order('found_at').limit(50)
    if (error) throw mapDatabaseError(error, 'PriceSheet')
    return ((data ?? []) as Row[]).map(toChange)
  }

  async markSent(id: string, at: string) {
    const { error } = await this.db.from('supplier_price_sheet_changes').update({ notified_at: at }).eq('id', id)
    if (error) throw mapDatabaseError(error, 'PriceSheet')
  }

  async sentReminders(websiteId: string, today: string): Promise<SentReminder[]> {
    const { data, error } = await this.db.from('supplier_schedule_reminders').select('item_key, last_date, days').eq('website_id', websiteId).gte('last_date', forgetBefore(today)).order('sent_at', { ascending: false }).limit(1000)
    if (error) throw mapDatabaseError(error, 'PriceSheet')
    return ((data ?? []) as Row[]).map((r) => ({ itemKey: String(r.item_key), lastDate: String(r.last_date), days: Number(r.days) }))
  }

  async markReminded(websiteId: string, items: RunningOut[]) {
    if (!items.length) return
    const { error } = await this.db.from('supplier_schedule_reminders').upsert(items.map((i) => ({ website_id: websiteId, item_key: i.key, last_date: i.lastDate, days: stepOf(i) })), { onConflict: 'website_id,item_key,last_date,days', ignoreDuplicates: true })
    if (error) throw mapDatabaseError(error, 'PriceSheet')
  }

  /** Published tour ghép with their last date that still runs. */
  async webTours(websiteId: string): Promise<WebTour[]> {
    const { data, error } = await this.db
      .from('group_tours')
      .select('id, name, recurrence, supplier_id, suppliers(short_name, full_name), group_tour_departures(departure_date)')
      .eq('website_id', websiteId)
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .neq('group_tour_departures.status', 'CANCELLED')
      .order('departure_date', { referencedTable: 'group_tour_departures', ascending: false })
      .limit(1, { referencedTable: 'group_tour_departures' })
      .limit(1000)
    if (error) throw mapDatabaseError(error, 'GroupTour')
    return ((data ?? []) as Row[]).map((r) => {
      const supplier = r.suppliers as { short_name: string | null; full_name: string } | null
      return {
        id: String(r.id),
        name: String(r.name),
        supplierId: text(r.supplier_id),
        supplierName: supplier ? supplier.short_name || supplier.full_name : undefined,
        lastDate: (r.group_tour_departures as { departure_date: string }[])[0]?.departure_date,
        recurrence: r.recurrence as WebTour['recurrence'],
      }
    })
  }

  async supplierNames(websiteId: string): Promise<Record<string, string>> {
    const { data, error } = await this.db.from('suppliers').select('id, short_name, full_name').eq('website_id', websiteId)
    if (error) throw mapDatabaseError(error, 'Supplier')
    return Object.fromEntries(((data ?? []) as Row[]).map((r) => [String(r.id), text(r.short_name) ?? String(r.full_name)]))
  }
}
