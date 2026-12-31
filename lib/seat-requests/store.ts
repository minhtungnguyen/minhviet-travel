import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import { withInternalCodePrefix } from '@/lib/group-tours/tour-code'
import type { SeatCustomer, SeatRequest } from '@/lib/seat-requests/model'

type Row = Record<string, unknown>
const COLUMNS = 'id, tour_id, supplier_id, departure_date, status, seats_left, customers, created_at, asked_at, answered_at, valid_until, tour:group_tours(name, code, internal_code), supplier:suppliers(code, short_name, full_name)'
const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined)
/** Migration 0084 is not on this database yet. */
export const seatTablesMissing = (e: PostgrestError | null) => ['42P01', 'PGRST205', '42703', 'PGRST204'].includes(e?.code ?? '')
/** A customer list never grows without end: the newest are kept. */
const CUSTOMERS_KEPT = 100

const toRequest = (r: Row): SeatRequest => {
  const tour = (r.tour ?? {}) as Row
  const supplier = (r.supplier ?? {}) as Row
  const code = text(tour.internal_code)
  return {
    id: String(r.id),
    tourId: String(r.tour_id),
    tourName: text(tour.name) ?? 'Tour đã gỡ',
    tourCode: code ? withInternalCodePrefix(code) : text(tour.code),
    supplierId: String(r.supplier_id),
    supplierName: [text(supplier.code), text(supplier.short_name) ?? text(supplier.full_name)].filter(Boolean).join(' · '),
    date: String(r.departure_date),
    status: r.status as SeatRequest['status'],
    seatsLeft: r.seats_left === null ? undefined : Number(r.seats_left),
    customers: (r.customers as SeatCustomer[] | null) ?? [],
    createdAt: String(r.created_at),
    askedAt: text(r.asked_at),
    answeredAt: text(r.answered_at),
    validUntil: text(r.valid_until),
  }
}

/** A tour of a supplier that must be asked, for "Thêm việc hỏi chỗ". */
export type AskTour = { id: string; name: string; supplierName: string; recurring: boolean; dates: string[] }

/** Session client: RLS of policies/0058. Admin client: leads and reminders. */
export class SeatRequestStore {
  private readonly db: SupabaseClient
  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as SupabaseClient
  }

  private async rows(read: PromiseLike<{ data: unknown; error: PostgrestError | null }>): Promise<SeatRequest[] | null> {
    const { data, error } = await read
    if (seatTablesMissing(error)) return null
    if (error) throw mapDatabaseError(error, 'SeatRequest')
    return ((data ?? []) as Row[]).map(toRequest)
  }

  /** Open questions about dates still ahead. null = migration 0084 is not there yet. */
  waiting(websiteId: string, today: string) {
    return this.rows(this.db.from('supplier_seat_requests').select(COLUMNS).eq('website_id', websiteId).eq('status', 'WAITING').gte('departure_date', today).order('created_at').limit(200))
  }

  answered(websiteId: string, today: string) {
    return this.rows(this.db.from('supplier_seat_requests').select(COLUMNS).eq('website_id', websiteId).neq('status', 'WAITING').gte('departure_date', today).order('answered_at', { ascending: false }).limit(50))
  }

  async byId(id: string): Promise<SeatRequest | undefined> {
    return (await this.rows(this.db.from('supplier_seat_requests').select(COLUMNS).eq('id', id)))?.[0]
  }

  private async open(tourId: string, date: string): Promise<SeatRequest | undefined> {
    return (await this.rows(this.db.from('supplier_seat_requests').select(COLUMNS).eq('tour_id', tourId).eq('departure_date', date).eq('status', 'WAITING')))?.[0]
  }

  /** null = this date is being asked already. */
  async create(tourId: string, date: string, customers?: SeatCustomer[]): Promise<SeatRequest | null> {
    const { data, error } = await this.db.from('supplier_seat_requests').insert({ tour_id: tourId, departure_date: date, ...(customers && { customers }) }).select('id').single()
    if (error?.code === '23505') return null
    if (error) throw mapDatabaseError(error, 'SeatRequest')
    return (await this.byId(String((data as Row).id))) ?? null
  }

  async answer(id: string, status: 'OPEN' | 'FULL', seatsLeft?: number): Promise<SeatRequest | undefined> {
    const { error } = await this.db.from('supplier_seat_requests').update({ status, seats_left: status === 'OPEN' ? (seatsLeft ?? null) : null }).eq('id', id)
    if (error) throw mapDatabaseError(error, 'SeatRequest')
    return this.byId(id)
  }

  /** Asked, no answer yet: the 4 hours start again (the database writes the real time). */
  async noReply(id: string) {
    const { error } = await this.db.from('supplier_seat_requests').update({ asked_at: new Date().toISOString() }).eq('id', id).eq('status', 'WAITING')
    if (error) throw mapDatabaseError(error, 'SeatRequest')
  }

  async askTours(websiteId: string, today: string): Promise<AskTour[]> {
    const { data, error } = await this.db
      .from('group_tours')
      .select('id, name, code, internal_code, recurrence, supplier:suppliers!inner(code, short_name, full_name, ask_seats), group_tour_departures(departure_date, status)')
      .eq('website_id', websiteId).eq('status', 'PUBLISHED').is('deleted_at', null).eq('supplier.ask_seats', true)
      .gte('group_tour_departures.departure_date', today).order('name').limit(1000)
    if (error) throw mapDatabaseError(error, 'GroupTour')
    return ((data ?? []) as unknown as Row[]).map((r) => {
      const { tourName, supplierName } = toRequest({ ...r, tour: r, tour_id: r.id })
      const dates = (r.group_tour_departures as { departure_date: string; status: string }[]).filter((d) => d.status !== 'CANCELLED').map((d) => d.departure_date).sort()
      return { id: String(r.id), name: tourName, supplierName, recurring: Boolean(r.recurrence), dates }
    })
  }

  /** null = the column is not there yet. */
  async supplierAsks(supplierId: string): Promise<boolean | null> {
    const { data, error } = await this.db.from('suppliers').select('ask_seats').eq('id', supplierId).maybeSingle()
    if (seatTablesMissing(error)) return null
    if (error) throw mapDatabaseError(error, 'Supplier')
    return (data as { ask_seats: boolean } | null)?.ask_seats ?? null
  }

  async setSupplierAsks(supplierId: string, asks: boolean) {
    const { data, error } = await this.db.from('suppliers').update({ ask_seats: asks }).eq('id', supplierId).select('id')
    if (error) throw mapDatabaseError(error, 'Supplier')
    if (!data?.length) throw new Error('Bạn chưa có quyền sửa nhà cung cấp này.')
  }

  /** Names this person may see (RLS); the others are only counted. */
  async customerNames(ids: string[]): Promise<Record<string, string>> {
    if (!ids.length) return {}
    const { data, error } = await this.db.from('form_submissions').select('id, full_name').in('id', ids.slice(0, 200))
    if (error) return {}
    return Object.fromEntries(((data ?? []) as Row[]).map((r) => [String(r.id), String(r.full_name)]))
  }

  // Admin client only from here on -------------------------------------------------

  /** One more customer for an open question. */
  async addCustomer(tourId: string, date: string, customer: SeatCustomer) {
    const open = await this.open(tourId, date)
    if (!open || open.customers.some((c) => c.id === customer.id)) return
    const { error } = await this.db.from('supplier_seat_requests').update({ customers: [...open.customers, customer].slice(-CUSTOMERS_KEPT) }).eq('id', open.id)
    if (error) throw mapDatabaseError(error, 'SeatRequest')
  }

  notReminded(websiteId: string, today: string) {
    return this.rows(this.db.from('supplier_seat_requests').select(COLUMNS).eq('website_id', websiteId).eq('status', 'WAITING').is('reminded_at', null).gte('departure_date', today).order('created_at').limit(100))
  }

  async markReminded(id: string, at: string) {
    const { error } = await this.db.from('supplier_seat_requests').update({ reminded_at: at }).eq('id', id)
    if (error) throw mapDatabaseError(error, 'SeatRequest')
  }
}
