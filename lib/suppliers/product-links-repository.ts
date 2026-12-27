import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import { AppError } from '@/shared/errors/app-error'
import { isMissingColumn, isMissingSupplierTable } from '@/lib/suppliers/repository'
import type { LinkableProduct, ProductKind, SourcedProduct } from '@/lib/suppliers/product-links'

type Row = Record<string, unknown>
const TABLES: Record<ProductKind, { table: 'group_tours' | 'showroom_items' | 'combos'; columns: string }> = {
  TOUR: { table: 'group_tours', columns: 'id, name, status, supplier_id, internal_code, source_ref' },
  HOTEL: { table: 'showroom_items', columns: 'id, name, status, supplier_id, internal_code' },
  CRUISE: { table: 'showroom_items', columns: 'id, name, status, supplier_id, internal_code' },
  COMBO: { table: 'combos', columns: 'id, name, status, supplier_id' },
}
const PAGE = 1000

const text = (value: unknown) => (value ? String(value) : undefined)

export class ProductLinkRepository {
  private readonly db: SupabaseClient

  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as SupabaseClient
  }

  /** Products of one kind, by name. A table or column this database does not have yet = none. */
  async products(websiteId: string, kind: ProductKind): Promise<SourcedProduct[]> {
    const { table, columns } = TABLES[kind]
    const rows: Row[] = []
    for (let from = 0; ; from += PAGE) {
      let query = this.db.from(table).select(columns).eq('website_id', websiteId).is('deleted_at', null)
      if (table === 'showroom_items') query = query.eq('kind', kind)
      const { data, error } = await query.order('name').order('id').range(from, from + PAGE - 1)
      if (error && (isMissingColumn(error) || isMissingSupplierTable(error))) return []
      if (error) throw mapDatabaseError(error, 'Product')
      rows.push(...((data ?? []) as unknown as Row[]))
      if ((data ?? []).length < PAGE) break
    }
    return rows.map((row) => ({
      id: String(row.id),
      kind,
      name: String(row.name ?? ''),
      status: row.status === 'PUBLISHED' || row.status === 'ARCHIVED' ? row.status : 'DRAFT',
      supplierId: text(row.supplier_id),
      internalCode: text(row.internal_code),
      sourceRef: text(row.source_ref),
    }))
  }

  /** KS_ codes of every hotel, deleted ones too: a number is never used twice. */
  async usedHotelCodes(websiteId: string): Promise<string[]> {
    const { data, error } = await this.db.from('showroom_items').select('internal_code').eq('website_id', websiteId).like('internal_code', 'KS\\_%')
    if (error && isMissingColumn(error)) return []
    if (error) throw mapDatabaseError(error, 'ShowroomItem')
    return ((data ?? []) as Row[]).map((row) => String(row.internal_code))
  }

  /**
   * Changes the supplier only (and a hotel's first code), and only while the
   * row is still as the person saw it. false = somebody changed it meanwhile.
   */
  async setSupplier(websiteId: string, seen: LinkableProduct, supplierId: string | null, newCode: string | undefined, userId: string): Promise<boolean> {
    const change = { supplier_id: supplierId, updated_by: userId, ...(newCode && { internal_code: newCode }) }
    let query = this.db.from(TABLES[seen.kind].table).update(change).eq('id', seen.id).eq('website_id', websiteId).is('deleted_at', null)
    query = seen.supplierId ? query.eq('supplier_id', seen.supplierId) : query.is('supplier_id', null)
    if (newCode) query = query.is('internal_code', null)
    const { data, error } = await query.select('id')
    if (error) this.fail(error)
    return (data ?? []).length > 0
  }

  private fail(error: PostgrestError): never {
    if (error.code === '23505') throw AppError.conflict('Mã vừa được người khác dùng, bấm lưu lại lần nữa.')
    if (error.code === '42501') throw AppError.forbidden('Bạn chưa có quyền sửa sản phẩm này.')
    // The supplier guards (policies/0036, 0038, 0043) already speak to staff.
    if (error.code === '23514' && /nhà cung cấp|Nhà cung cấp|Mã/.test(error.message)) throw AppError.validation(error.message)
    throw mapDatabaseError(error, 'Product')
  }
}
