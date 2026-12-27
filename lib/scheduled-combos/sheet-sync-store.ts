import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import { AppError } from '@/shared/errors/app-error'
import { importChangeSchema, type ImportChange, type ImportSummary } from '@/lib/scheduled-combos/schema'
import { PRICE_SYNCS, type PriceSync, type SyncChange, type SyncCounts } from '@/lib/scheduled-combos/sheet-sync'

export type SheetSettings = { sheetId?: string; sheetSync: boolean; priceSync: PriceSync; checkedAt?: string; error?: string; result?: SyncCounts }
export type SheetState = SheetSettings & { id: string; alertedAt?: string }
type Row = Record<string, unknown>

const COLUMNS = 'id, sheet_id, sheet_sync, price_sync, sheet_checked_at, sheet_error, sheet_alerted_at, sheet_result'
/** Migration 0058 is not on this database yet. */
const missing = (e: PostgrestError) => ['42703', '42P01', 'PGRST204', 'PGRST205'].includes(e.code)
const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined)

const toState = (r: Row): SheetState => ({
  id: String(r.id),
  sheetId: text(r.sheet_id),
  sheetSync: r.sheet_sync === true,
  priceSync: PRICE_SYNCS.find((p) => p === r.price_sync) ?? 'NEW_ONLY',
  checkedAt: text(r.sheet_checked_at),
  error: text(r.sheet_error),
  alertedAt: text(r.sheet_alerted_at),
  result: (r.sheet_result as SyncCounts | null) ?? undefined,
})

/** Columns of migration 0058, read apart from the combo so every other screen works without them. */
export class SheetSyncStore {
  private readonly db: SupabaseClient
  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as SupabaseClient
  }

  /** null = migration 0058 is not on this database yet. */
  async settings(comboId: string): Promise<SheetSettings | null> {
    const { data, error } = await this.db.from('combos').select(COLUMNS).eq('id', comboId).maybeSingle()
    if (error && missing(error)) return null
    if (error) throw mapDatabaseError(error, 'Combo')
    return data ? toState(data as Row) : null
  }

  async saveSettings(comboId: string, s: Pick<SheetSettings, 'sheetId' | 'sheetSync' | 'priceSync'>) {
    const { data, error } = await this.db.from('combos').update({ sheet_id: s.sheetId ?? null, sheet_sync: s.sheetSync, price_sync: s.priceSync, sheet_error: null, sheet_alerted_at: null }).eq('id', comboId).select('id')
    if (error) throw mapDatabaseError(error, 'Combo')
    if (!data?.length) throw AppError.forbidden('Không lưu được: bạn chưa có quyền với combo này.')
  }

  /** Combos whose sheet is switched on. Archived combos are left alone. */
  async active(websiteId: string): Promise<SheetState[] | null> {
    const { data, error } = await this.db.from('combos').select(COLUMNS).eq('website_id', websiteId).eq('sheet_sync', true).neq('status', 'ARCHIVED').is('deleted_at', null).order('position')
    if (error && missing(error)) return null
    if (error) throw mapDatabaseError(error, 'Combo')
    return ((data ?? []) as Row[]).filter((r) => r.sheet_id).map(toState)
  }

  async apply(comboId: string, changes: SyncChange[], checkedAt: string, result: SyncCounts): Promise<number> {
    const { data, error } = await this.db.rpc('sync_combo_schedule', { p_combo: comboId, p_changes: changes, p_checked_at: checkedAt, p_result: result })
    if (error) throw mapDatabaseError(error, 'Combo')
    return Number(data)
  }

  async fail(comboId: string, message: string, alertedAt?: string) {
    const { error } = await this.db.from('combos').update({ sheet_error: message.slice(0, 500), ...(alertedAt ? { sheet_alerted_at: alertedAt } : {}) }).eq('id', comboId)
    if (error) throw mapDatabaseError(error, 'Combo')
  }

  /** Prices waiting from earlier readings, and the ones a person already turned down. */
  async sheetImports(comboId: string) {
    const { data, error } = await this.db.from('combo_imports').select('id, source_kind, status, created_at, applied_at, applied_keys, changes').eq('combo_id', comboId).order('created_at', { ascending: false }).limit(30)
    if (error) throw mapDatabaseError(error, 'ComboImport')
    const rows = ((data ?? []) as Row[]).map((r) => ({ ...r, changes: importChangeSchema.array().catch([]).parse(r.changes) }) as Row & { changes: ImportChange[] })
    const sheet = rows.filter((r) => r.source_kind === 'GOOGLE_SHEET')
    const lastApplied = Math.max(0, ...rows.filter((r) => r.applied_at).map((r) => Date.parse(String(r.applied_at))))
    return {
      pending: sheet
        .filter((r) => r.status === 'PENDING')
        .map((r) => ({ id: String(r.id), changes: r.changes, /** The database refuses a list older than the last approval. */ stale: Date.parse(String(r.created_at)) < lastApplied })),
      declined: sheet.flatMap((r) => (r.status === 'DISCARDED' ? r.changes : r.status === 'APPLIED' ? r.changes.filter((c) => !((r.applied_keys as string[] | null) ?? []).includes(c.key)) : [])),
    }
  }

  private async insert(comboId: string, values: Row): Promise<string> {
    const { data, error } = await this.db.from('combo_imports').insert({ combo_id: comboId, source_kind: 'GOOGLE_SHEET', ...values }).select('id').single()
    if (error) throw mapDatabaseError(error, 'ComboImport')
    return String((data as Row).id)
  }

  /** History only: what went on the website by itself. */
  addPublished(comboId: string, changes: ImportChange[], summary: ImportSummary) {
    return this.insert(comboId, { source_name: 'Google Sheet, tự lên web', changes, summary, status: 'APPLIED', applied_keys: changes.map((c) => c.key), applied_at: new Date().toISOString() })
  }
  addWaiting(comboId: string, changes: ImportChange[], summary: ImportSummary) {
    return this.insert(comboId, { source_name: 'Google Sheet, giá chờ duyệt', changes, summary })
  }
  /** Lists nobody has decided on, replaced by a newer reading. */
  async dropPending(ids: string[]) {
    if (!ids.length) return
    const { error } = await this.db.from('combo_imports').delete().in('id', ids).eq('status', 'PENDING').eq('source_kind', 'GOOGLE_SHEET')
    if (error) throw mapDatabaseError(error, 'ComboImport')
  }
}
