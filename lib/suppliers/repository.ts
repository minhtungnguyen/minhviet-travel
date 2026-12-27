import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import { AppError } from '@/shared/errors/app-error'
import { SUPPLIER_SERVICE_TYPES, type Supplier, type SupplierInput, type SupplierServiceType } from '@/lib/suppliers/schema'

type Row = Record<string, unknown>
const BASE_COLUMNS: string =
  'id, code, full_name, short_name, phone, email, website, director_name, contact_name, contact_phone, contact_email, note, status, updated_at'
/** Columns of migration 0054 (chuẩn hóa NCC, 15/12/2026). */
const STANDARD_COLUMNS = 'tax_code, service_types, relation, brand_group, promo_requirements'
const COLUMNS: string = `${BASE_COLUMNS}, ${STANDARD_COLUMNS}`

/** "column does not exist" before migration 0054 (Postgres 42703, PostgREST PGRST204). */
export const isMissingColumn = (error: PostgrestError | null) =>
  error?.code === '42703' || error?.code === 'PGRST204' || /column .* does not exist|Could not find the .* column/i.test(error?.message ?? '')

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
    taxCode: text(row.tax_code),
    serviceTypes: Array.isArray(row.service_types)
      ? (row.service_types as unknown[]).filter((v): v is SupplierServiceType => SUPPLIER_SERVICE_TYPES.includes(v as SupplierServiceType))
      : [],
    relation: row.relation === 'DIRECT' || row.relation === 'AGENT' ? row.relation : undefined,
    brandGroup: text(row.brand_group),
    promoRequirements: text(row.promo_requirements),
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

function toStandardRow(input: SupplierInput) {
  return {
    tax_code: input.taxCode ?? null,
    service_types: input.serviceTypes,
    relation: input.relation ?? null,
    brand_group: input.brandGroup ?? null,
    promo_requirements: input.promoRequirements ?? null,
  }
}

export type LinkedProduct = { supplierId: string; name: string; kind: 'TOUR' | 'HOTEL' | 'CRUISE' | 'COMBO' }

export class SupplierRepository {
  private readonly db: SupabaseClient

  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as SupabaseClient
  }

  private fail(error: PostgrestError): never {
    if (error.code === '23505' && /tax_code/.test(error.message)) {
      throw AppError.conflict('Mã số thuế này đã thuộc một nhà cung cấp khác. Mở hồ sơ cũ thay vì tạo mới.')
    }
    if (error.code === '23505') throw AppError.conflict('Ký hiệu này đã có nhà cung cấp khác dùng. Mỗi nhà cung cấp một ký hiệu riêng.')
    if (error.code === '23514' && /tour codes|hotel codes/.test(error.message)) {
      throw AppError.conflict('Ký hiệu này đã nằm trong mã nội bộ của tour / khách sạn, không đổi được nữa.')
    }
    throw mapDatabaseError(error, 'Supplier')
  }

  /** false until migration 0054 adds the standardisation columns. */
  standardReady = true

  /** null = the table is not on this database yet (migration 0052). RLS hides everything without a supplier permission. */
  async list(websiteId: string): Promise<Supplier[] | null> {
    let { data, error } = await this.db.from('suppliers').select(COLUMNS).eq('website_id', websiteId).order('code')
    if (isMissingColumn(error)) {
      this.standardReady = false
      ;({ data, error } = await this.db.from('suppliers').select(BASE_COLUMNS).eq('website_id', websiteId).order('code'))
    }
    if (isMissingSupplierTable(error)) return null
    if (error) this.fail(error)
    return ((data ?? []) as unknown as Row[]).map(mapSupplierRow)
  }

  async findById(id: string): Promise<(Supplier & { websiteId: string }) | null> {
    let { data, error } = await this.db.from('suppliers').select(`${COLUMNS}, website_id`).eq('id', id).maybeSingle()
    if (isMissingColumn(error)) {
      this.standardReady = false
      ;({ data, error } = await this.db.from('suppliers').select(`${BASE_COLUMNS}, website_id`).eq('id', id).maybeSingle())
    }
    if (isMissingSupplierTable(error)) return null
    if (error) this.fail(error)
    return data ? { ...mapSupplierRow(data as unknown as Row), websiteId: String((data as unknown as Row).website_id) } : null
  }

  async create(websiteId: string, input: SupplierInput, userId: string): Promise<string> {
    const base = { ...toRow(input), website_id: websiteId, created_by: userId, updated_by: userId }
    let { data, error } = await this.db.from('suppliers').insert({ ...base, ...toStandardRow(input) }).select('id').single()
    // Before migration 0054 the new fields are dropped (the form says so).
    if (isMissingColumn(error)) ({ data, error } = await this.db.from('suppliers').insert(base).select('id').single())
    if (error) this.fail(error)
    return String((data as Row).id)
  }

  async update(id: string, input: SupplierInput, userId: string): Promise<void> {
    const base = { ...toRow(input), updated_by: userId }
    let { error } = await this.db.from('suppliers').update({ ...base, ...toStandardRow(input) }).eq('id', id)
    if (isMissingColumn(error)) ({ error } = await this.db.from('suppliers').update(base).eq('id', id))
    if (error) this.fail(error)
  }

  /** Products (not deleted) that name a supplier: tours, hotels, cruises (migration 0054) and combos (0057). */
  async linkedProducts(websiteId: string): Promise<LinkedProduct[]> {
    const read = async (table: 'group_tours' | 'showroom_items' | 'combos', columns: string, kindOf: (row: Row) => LinkedProduct['kind']) => {
      const { data, error } = await this.db
        .from(table)
        .select(columns)
        .eq('website_id', websiteId)
        .is('deleted_at', null)
        .not('supplier_id', 'is', null)
      // A table or column this database does not have yet = no products there.
      if (error) return []
      return ((data ?? []) as unknown as Row[]).map((row) => ({ supplierId: String(row.supplier_id), name: String(row.name ?? ''), kind: kindOf(row) }))
    }
    const lists = await Promise.all([
      read('group_tours', 'supplier_id, name', () => 'TOUR'),
      read('showroom_items', 'supplier_id, name, kind', (row) => (row.kind === 'CRUISE' ? 'CRUISE' : 'HOTEL')),
      read('combos', 'supplier_id, name', () => 'COMBO'),
    ])
    return lists.flat()
  }
}
