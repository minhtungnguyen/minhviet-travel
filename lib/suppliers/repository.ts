import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import { AppError } from '@/shared/errors/app-error'
import type { Supplier, SupplierInput } from '@/lib/suppliers/schema'
import type { SupplierCategory, SupplierTier } from '@/lib/suppliers/groups'
import type { SupplierContact, SupplierContactInput, SupplierTerms, SupplierTermsInput } from '@/lib/suppliers/contacts-terms'
import type { Province } from '@/lib/suppliers/areas'

type Row = Record<string, unknown>
const BASE_COLUMNS: string =
  'id, code, full_name, short_name, phone, email, website, director_name, contact_name, contact_phone, contact_email, note, status, updated_at'
/** Columns of migration 0054 (chuẩn hóa NCC, 15/12/2026). */
const STANDARD_COLUMNS = 'tax_code, service_types, relation, brand_group, promo_requirements'
/** Columns of migration 0065 (địa chỉ, nơi phục vụ). */
const PLACE_COLUMNS = 'address, province_code, service_countries, service_provinces'
/** Newest first: the first set this database knows is used. */
const COLUMN_SETS: string[] = [`${BASE_COLUMNS}, ${STANDARD_COLUMNS}, ${PLACE_COLUMNS}`, `${BASE_COLUMNS}, ${STANDARD_COLUMNS}`, BASE_COLUMNS]
const CONTACT_COLUMNS = 'id, supplier_id, name, role_title, service_types, phone, zalo, email, note, is_primary, status'
const TERMS_COLUMNS = 'category_key, deposit_percent, balance_days_before, deposit_note, cancellation, confirm_hours, booking_channel, note, checked_on'

/** "column does not exist" before migration 0054 (Postgres 42703, PostgREST PGRST204). */
export const isMissingColumn = (error: PostgrestError | null) =>
  error?.code === '42703' || error?.code === 'PGRST204' || /column .* does not exist|Could not find the .* column/i.test(error?.message ?? '')

/** "relation does not exist" (before migration 0052) in Postgres or PostgREST words. */
export const isMissingSupplierTable = (error: PostgrestError | null) =>
  error?.code === '42P01' || error?.code === 'PGRST205' || /does not exist|schema cache/i.test(error?.message ?? '')

const list = (value: unknown) => (Array.isArray(value) ? value.map(String) : [])
const num = (value: unknown) => (value === null || value === undefined ? undefined : Number(value))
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
    serviceTypes: list(row.service_types),
    relation: row.relation === 'DIRECT' || row.relation === 'AGENT' ? row.relation : undefined,
    brandGroup: text(row.brand_group),
    promoRequirements: text(row.promo_requirements),
    address: text(row.address),
    provinceCode: text(row.province_code),
    serviceCountries: list(row.service_countries),
    serviceProvinces: list(row.service_provinces),
  }
}

const mapContact = (row: Row): SupplierContact => ({
  id: String(row.id),
  supplierId: String(row.supplier_id),
  name: text(row.name),
  roleTitle: text(row.role_title),
  serviceTypes: list(row.service_types),
  phone: text(row.phone),
  zalo: text(row.zalo),
  email: text(row.email),
  note: text(row.note),
  isPrimary: row.is_primary === true,
  archived: row.status === 'ARCHIVED',
})

function toRow(input: SupplierInput) {
  return {
    code: input.code,
    full_name: input.fullName,
    short_name: input.shortName ?? null,
    phone: input.phone ?? null,
    email: input.email ?? null,
    website: input.website ?? null,
    director_name: input.directorName ?? null,
    note: input.note ?? null,
    status: input.status,
  }
}

const toContactRow = (input: SupplierInput) => ({
  contact_name: input.contactName ?? null,
  contact_phone: input.contactPhone ?? null,
  contact_email: input.contactEmail ?? null,
})

const toPlaceRow = (input: SupplierInput) => ({
  address: input.address ?? null,
  province_code: input.provinceCode ?? null,
  service_countries: input.serviceCountries,
  service_provinces: input.serviceProvinces,
})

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
    if (error.code === '23505' && /supplier_categories/.test(error.message)) throw AppError.conflict('Đã có nhóm mang tên này.')
    if (error.code === '23505') throw AppError.conflict('Ký hiệu này đã có nhà cung cấp khác dùng. Mỗi nhà cung cấp một ký hiệu riêng.')
    if (error.code === '23514' && /tour codes|hotel codes/.test(error.message)) {
      throw AppError.conflict('Ký hiệu này đã nằm trong mã nội bộ của tour / khách sạn, không đổi được nữa.')
    }
    // Guards of migration 0065 / policies 0047 already speak to staff.
    if (error.code === '23514' && /danh mục|Danh mục|nhà cung cấp|điều kiện/.test(error.message)) throw AppError.validation(error.message)
    throw mapDatabaseError(error, 'Supplier')
  }

  /** false until migration 0054 adds the standardisation columns. */
  standardReady = true
  /** false until migration 0065 adds places, contacts, terms and editable groups. */
  detailsReady = true

  private async readRows<T>(read: (columns: string) => PromiseLike<{ data: T; error: PostgrestError | null }>): Promise<T | null> {
    for (const [i, columns] of COLUMN_SETS.entries()) {
      const { data, error } = await read(columns)
      if (isMissingColumn(error) && i < COLUMN_SETS.length - 1) continue
      if (isMissingSupplierTable(error)) return null
      if (error) this.fail(error)
      this.detailsReady = i === 0
      this.standardReady = i <= 1
      return data
    }
    return null
  }

  /** null = the table is not on this database yet (migration 0052). RLS hides everything without a supplier permission. */
  async list(websiteId: string): Promise<Supplier[] | null> {
    const rows = await this.readRows((columns) => this.db.from('suppliers').select(columns).eq('website_id', websiteId).order('code'))
    return rows ? (rows as unknown as Row[]).map(mapSupplierRow) : null
  }

  async findById(id: string): Promise<(Supplier & { websiteId: string }) | null> {
    const row = (await this.readRows((columns) => this.db.from('suppliers').select(`${columns}, website_id`).eq('id', id).maybeSingle())) as unknown as Row | null
    return row ? { ...mapSupplierRow(row), websiteId: String(row.website_id) } : null
  }

  async create(websiteId: string, input: SupplierInput, userId: string): Promise<string> {
    const base = { ...toRow(input), ...toContactRow(input), website_id: websiteId, created_by: userId, updated_by: userId }
    // Before migrations 0065 / 0054 the newer fields are dropped (the form says so).
    const rows = [{ ...base, ...toStandardRow(input), ...toPlaceRow(input) }, { ...base, ...toStandardRow(input) }, base]
    for (const [i, row] of rows.entries()) {
      const { data, error } = await this.db.from('suppliers').insert(row).select('id').single()
      if (isMissingColumn(error) && i < rows.length - 1) continue
      if (error) this.fail(error)
      return String((data as Row).id)
    }
    throw AppError.validation('Chưa lưu được nhà cung cấp.')
  }

  async update(id: string, input: SupplierInput, userId: string): Promise<void> {
    const base = { ...toRow(input), updated_by: userId }
    const old = { ...base, ...toContactRow(input) }
    // With migration 0065 contacts have their own table; the main one is copied back by the database.
    const rows = [{ ...base, ...toStandardRow(input), ...toPlaceRow(input) }, { ...old, ...toStandardRow(input) }, old]
    for (const [i, row] of rows.entries()) {
      const { error } = await this.db.from('suppliers').update(row).eq('id', id)
      if (isMissingColumn(error) && i < rows.length - 1) continue
      if (error) this.fail(error)
      return
    }
  }

  /** null before migration 0065. */
  async listCategories(websiteId: string): Promise<SupplierCategory[] | null> {
    const { data, error } = await this.db
      .from('supplier_categories')
      .select('id, key, name, tier, sort_order, status')
      .eq('website_id', websiteId)
      .order('sort_order')
      .order('name')
    if (isMissingSupplierTable(error)) return null
    if (error) this.fail(error)
    return ((data ?? []) as Row[]).map((row) => ({
      id: String(row.id),
      key: String(row.key),
      name: String(row.name),
      tier: row.tier as SupplierTier,
      sortOrder: Number(row.sort_order),
      active: row.status === 'ACTIVE',
    }))
  }

  async createCategory(websiteId: string, input: { key: string; name: string; tier: SupplierTier; sortOrder: number }) {
    const { error } = await this.db
      .from('supplier_categories')
      .insert({ website_id: websiteId, key: input.key, name: input.name, tier: input.tier, sort_order: input.sortOrder })
    if (error) this.fail(error)
  }

  async updateCategory(websiteId: string, id: string, input: { name: string; tier: SupplierTier; sortOrder: number; active: boolean }) {
    const { error, count } = await this.db
      .from('supplier_categories')
      .update({ name: input.name, tier: input.tier, sort_order: input.sortOrder, status: input.active ? 'ACTIVE' : 'HIDDEN' }, { count: 'exact' })
      .eq('id', id)
      .eq('website_id', websiteId)
    if (error) this.fail(error)
    if (count === 0) throw AppError.notFound('SupplierCategory', id)
  }

  /** Main contact first. Of one supplier, or of every supplier of the website. [] before migration 0065. */
  async listContacts(where: { websiteId: string } | { supplierId: string }): Promise<SupplierContact[]> {
    const query = this.db.from('supplier_contacts').select(CONTACT_COLUMNS)
    const { data, error } = await ('supplierId' in where ? query.eq('supplier_id', where.supplierId) : query.eq('website_id', where.websiteId).eq('status', 'ACTIVE'))
      .order('is_primary', { ascending: false })
      .order('created_at')
    if (isMissingSupplierTable(error)) return []
    if (error) this.fail(error)
    return ((data ?? []) as Row[]).map(mapContact)
  }

  async saveContact(websiteId: string, supplierId: string, id: string | null, input: SupplierContactInput) {
    const row: Row = {
      name: input.name ?? null,
      role_title: input.roleTitle ?? null,
      service_types: input.serviceTypes,
      phone: input.phone ?? null,
      zalo: input.zalo ?? null,
      email: input.email ?? null,
      note: input.note ?? null,
      // Another contact takes over by being made main; the box is never simply switched off.
      ...(input.isPrimary ? { is_primary: true } : {}),
    }
    if (!id) {
      const { error } = await this.db.from('supplier_contacts').insert({ ...row, website_id: websiteId, supplier_id: supplierId })
      if (error) this.fail(error)
      return
    }
    const { error, count } = await this.db.from('supplier_contacts').update(row, { count: 'exact' }).eq('id', id).eq('supplier_id', supplierId)
    if (error) this.fail(error)
    if (count === 0) throw AppError.notFound('SupplierContact', id)
  }

  async setContactArchived(supplierId: string, id: string, archived: boolean) {
    const { error, count } = await this.db
      .from('supplier_contacts')
      .update({ status: archived ? 'ARCHIVED' : 'ACTIVE' }, { count: 'exact' })
      .eq('id', id)
      .eq('supplier_id', supplierId)
    if (error) this.fail(error)
    if (count === 0) throw AppError.notFound('SupplierContact', id)
  }

  /** RLS returns nothing without supplier.terms.read. */
  async listTerms(supplierId: string): Promise<SupplierTerms[]> {
    const { data, error } = await this.db.from('supplier_service_terms').select(TERMS_COLUMNS).eq('supplier_id', supplierId)
    if (isMissingSupplierTable(error)) return []
    if (error) this.fail(error)
    return ((data ?? []) as Row[]).map((row) => ({
      categoryKey: String(row.category_key),
      depositPercent: num(row.deposit_percent),
      balanceDaysBefore: num(row.balance_days_before),
      depositNote: text(row.deposit_note),
      cancellation: text(row.cancellation),
      confirmHours: num(row.confirm_hours),
      bookingChannel: text(row.booking_channel),
      note: text(row.note),
      checkedOn: text(row.checked_on),
    }))
  }

  async saveTerms(websiteId: string, supplierId: string, input: SupplierTermsInput) {
    const { error } = await this.db.from('supplier_service_terms').upsert(
      {
        website_id: websiteId,
        supplier_id: supplierId,
        category_key: input.categoryKey,
        deposit_percent: input.depositPercent ?? null,
        balance_days_before: input.balanceDaysBefore ?? null,
        deposit_note: input.depositNote ?? null,
        cancellation: input.cancellation ?? null,
        confirm_hours: input.confirmHours ?? null,
        booking_channel: input.bookingChannel ?? null,
        note: input.note ?? null,
        checked_on: input.checkedOn ?? null,
      },
      { onConflict: 'supplier_id,category_key' },
    )
    if (error) this.fail(error)
  }

  /** Provinces of Vietnam. [] before migration 0065 / seed 0072 (no other names yet). */
  async listProvinces(): Promise<Province[]> {
    const { data, error } = await this.db.from('provinces').select('code, name, aliases').eq('country_code', 'VN').eq('status', 'ACTIVE')
    if (error) return []
    return ((data ?? []) as Row[])
      .map((row) => ({ code: String(row.code), name: String(row.name), aliases: list(row.aliases) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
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
