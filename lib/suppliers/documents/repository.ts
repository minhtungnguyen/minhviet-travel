import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import { AppError } from '@/shared/errors/app-error'
import { SUPPLIER_DOC_KINDS, type SupplierDoc, type SupplierDocInput, type SupplierDocKind } from '@/lib/suppliers/documents/model'

type Row = Record<string, unknown>
const COLUMNS: string =
  'id, supplier_id, showroom_item_id, kind, title, content, links, file_path, file_name, file_size, file_mime, valid_from, valid_to, stay_from, stay_to, new_bookings_only, min_nights, status, created_at, updated_at'

/** Before migration 0054 the table does not exist (Postgres 42P01 / PostgREST PGRST205). */
export const isMissingDocsTable = (error: PostgrestError | null) =>
  error?.code === '42P01' || error?.code === 'PGRST205' || /supplier_documents.*(does not exist|schema cache)/i.test(error?.message ?? '')

const text = (value: unknown) => (value === null || value === undefined || value === '' ? undefined : String(value))

export function mapDocRow(row: Row): SupplierDoc & { filePath?: string } {
  const kind = (SUPPLIER_DOC_KINDS as readonly string[]).includes(String(row.kind)) ? (row.kind as SupplierDocKind) : 'OTHER'
  return {
    id: String(row.id),
    supplierId: String(row.supplier_id),
    showroomItemId: text(row.showroom_item_id),
    kind,
    title: String(row.title ?? ''),
    content: text(row.content),
    links: Array.isArray(row.links)
      ? (row.links as Row[]).filter((l) => typeof l?.url === 'string').map((l) => ({ label: String(l.label ?? ''), url: String(l.url) }))
      : [],
    filePath: text(row.file_path),
    file: row.file_name ? { name: String(row.file_name), size: row.file_size ? Number(row.file_size) : undefined, mime: text(row.file_mime) } : undefined,
    validFrom: text(row.valid_from),
    validTo: text(row.valid_to),
    stayFrom: text(row.stay_from),
    stayTo: text(row.stay_to),
    newBookingsOnly: row.new_bookings_only === true,
    minNights: row.min_nights ? Number(row.min_nights) : undefined,
    status: row.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE',
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  }
}

export type DocFile = { path: string; name: string; size: number; mime: string; sha256: string }

function toRow(input: SupplierDocInput) {
  return {
    kind: input.kind,
    title: input.title,
    content: input.content ?? null,
    links: input.links,
    showroom_item_id: input.showroomItemId ?? null,
    valid_from: input.validFrom ?? null,
    valid_to: input.validTo ?? null,
    stay_from: input.stayFrom ?? null,
    stay_to: input.stayTo ?? null,
    new_bookings_only: input.newBookingsOnly,
    min_nights: input.minNights ?? null,
  }
}

const fileRow = (file: DocFile) => ({
  file_path: file.path,
  file_name: file.name,
  file_size: file.size,
  file_mime: file.mime,
  file_sha256: file.sha256,
})

/** Session client only: RLS (policies/0036) decides which rows this person sees and writes. */
export class SupplierDocRepository {
  private readonly db: SupabaseClient

  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as SupabaseClient
  }

  private fail(error: PostgrestError): never {
    if (error.code === '42501') throw AppError.forbidden('Bạn chưa có quyền với loại tài liệu này.')
    throw mapDatabaseError(error, 'SupplierDocument')
  }

  /** null = migration 0054 not applied yet. */
  async listForSupplier(supplierId: string): Promise<(SupplierDoc & { filePath?: string })[] | null> {
    const { data, error } = await this.db
      .from('supplier_documents')
      .select(COLUMNS)
      .eq('supplier_id', supplierId)
      .order('status')
      .order('valid_to', { ascending: false, nullsFirst: true })
      .order('created_at', { ascending: false })
    if (isMissingDocsTable(error)) return null
    if (error) this.fail(error)
    return ((data ?? []) as unknown as Row[]).map(mapDocRow)
  }

  /** Active documents with an end date, for the "Nhắc việc" block on the list page. */
  async listDated(websiteId: string): Promise<SupplierDoc[]> {
    const { data, error } = await this.db
      .from('supplier_documents')
      .select(COLUMNS)
      .eq('website_id', websiteId)
      .eq('status', 'ACTIVE')
      .not('valid_to', 'is', null)
      .limit(500)
    if (error) return []
    return ((data ?? []) as unknown as Row[]).map(mapDocRow)
  }

  async findById(id: string): Promise<(SupplierDoc & { filePath?: string; websiteId: string }) | null> {
    const { data, error } = await this.db.from('supplier_documents').select(`${COLUMNS}, website_id`).eq('id', id).maybeSingle()
    if (isMissingDocsTable(error)) return null
    if (error) this.fail(error)
    return data ? { ...mapDocRow(data as unknown as Row), websiteId: String((data as unknown as Row).website_id) } : null
  }

  async create(websiteId: string, supplierId: string, input: SupplierDocInput, file: DocFile | null): Promise<string> {
    const { data, error } = await this.db
      .from('supplier_documents')
      .insert({ ...toRow(input), ...(file ? fileRow(file) : {}), website_id: websiteId, supplier_id: supplierId })
      .select('id')
      .single()
    if (error) this.fail(error)
    return String((data as Row).id)
  }

  async update(id: string, input: SupplierDocInput, file: DocFile | null): Promise<void> {
    const { error, count } = await this.db
      .from('supplier_documents')
      .update({ ...toRow(input), ...(file ? fileRow(file) : {}) }, { count: 'exact' })
      .eq('id', id)
    if (error) this.fail(error)
    if (count === 0) throw AppError.forbidden('Bạn chưa có quyền sửa tài liệu này.')
  }

  async setStatus(id: string, status: 'ACTIVE' | 'ARCHIVED'): Promise<void> {
    const { error, count } = await this.db.from('supplier_documents').update({ status }, { count: 'exact' }).eq('id', id)
    if (error) this.fail(error)
    if (count === 0) throw AppError.forbidden('Bạn chưa có quyền sửa tài liệu này.')
  }

  /** Hotels the person can pick for "tài liệu này về khách sạn nào" (showroom.read via RLS). */
  async hotelOptions(websiteId: string): Promise<{ id: string; name: string }[]> {
    const { data, error } = await this.db
      .from('showroom_items')
      .select('id, name')
      .eq('website_id', websiteId)
      .eq('kind', 'HOTEL')
      .is('deleted_at', null)
      .order('name')
    if (error) return []
    return ((data ?? []) as Row[]).map((r) => ({ id: String(r.id), name: String(r.name) }))
  }
}
