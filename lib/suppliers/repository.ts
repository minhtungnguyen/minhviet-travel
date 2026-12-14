import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import { AppError } from '@/shared/errors/app-error'
import type { Supplier, SupplierInput } from '@/lib/suppliers/schema'

type Row = Record<string, unknown>
const COLUMNS =
  'id, code, full_name, short_name, phone, email, website, director_name, contact_name, contact_phone, contact_email, note, status, updated_at'

/** "relation does not exist" (before migration 0052) in Postgres or PostgREST words. */
export const isMissingSupplierTable = (error: PostgrestError | null) =>
  error?.code === '42P01' || error?.code === 'PGRST205' || /does not exist|schema cache/i.test(error?.message ?? '')

const text = (value: unknown) => (value === null || value === undefined || value === '' ? undefined : String(value))

export function mapSupplierRow(row: Row): Supplier {
  return {
    id: String(row.id),
    code: String(row.code),
    fullName: String(row.full_name),
    shortName: text(row.short_name),
    phone: text(row.phone),
    email: text(row.email),
    website: text(row.website),
    directorName: text(row.director_name),
    contactName: text(row.contact_name),
    contactPhone: text(row.contact_phone),
    contactEmail: text(row.contact_email),
    note: text(row.note),
    status: row.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    updatedAt: text(row.updated_at),
  }
}

function toRow(input: SupplierInput) {
  return {
    code: input.code,
    full_name: input.fullName,
    short_name: input.shortName ?? null,
    phone: input.phone ?? null,
    email: input.email ?? null,
    website: input.website ?? null,
    director_name: input.directorName ?? null,
    contact_name: input.contactName ?? null,
    contact_phone: input.contactPhone ?? null,
    contact_email: input.contactEmail ?? null,
    note: input.note ?? null,
    status: input.status,
  }
}

export class SupplierRepository {
  private readonly db: SupabaseClient

  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as SupabaseClient
  }

  private fail(error: PostgrestError): never {
    if (error.code === '23505') throw AppError.conflict('Ký hiệu này đã có nhà cung cấp khác dùng. Mỗi nhà cung cấp một ký hiệu riêng.')
    if (error.code === '23514' && /tour codes/.test(error.message)) {
      throw AppError.conflict('Ký hiệu này đã nằm trong mã tour nội bộ, không đổi được nữa.')
    }
    throw mapDatabaseError(error, 'Supplier')
  }

  /** null = the table is not on this database yet (migration 0052). RLS hides everything without supplier.read. */
  async list(websiteId: string): Promise<Supplier[] | null> {
    const { data, error } = await this.db.from('suppliers').select(COLUMNS).eq('website_id', websiteId).order('code')
    if (isMissingSupplierTable(error)) return null
    if (error) this.fail(error)
    return ((data ?? []) as Row[]).map(mapSupplierRow)
  }

  async findById(id: string): Promise<(Supplier & { websiteId: string }) | null> {
    const { data, error } = await this.db.from('suppliers').select(`${COLUMNS}, website_id`).eq('id', id).maybeSingle()
    if (isMissingSupplierTable(error)) return null
    if (error) this.fail(error)
    return data ? { ...mapSupplierRow(data as Row), websiteId: String((data as Row).website_id) } : null
  }

  async create(websiteId: string, input: SupplierInput, userId: string): Promise<string> {
    const { data, error } = await this.db
      .from('suppliers')
      .insert({ ...toRow(input), website_id: websiteId, created_by: userId, updated_by: userId })
      .select('id')
      .single()
    if (error) this.fail(error)
    return String((data as Row).id)
  }

  async update(id: string, input: SupplierInput, userId: string): Promise<void> {
    const { error } = await this.db.from('suppliers').update({ ...toRow(input), updated_by: userId }).eq('id', id)
    if (error) this.fail(error)
  }

  /** How many tours (not deleted) use each supplier. */
  async tourCounts(websiteId: string): Promise<Map<string, number>> {
    const { data, error } = await this.db
      .from('group_tours')
      .select('supplier_id')
      .eq('website_id', websiteId)
      .is('deleted_at', null)
      .not('supplier_id', 'is', null)
    const counts = new Map<string, number>()
    if (error) return counts
    for (const row of (data ?? []) as Row[]) counts.set(String(row.supplier_id), (counts.get(String(row.supplier_id)) ?? 0) + 1)
    return counts
  }
}
