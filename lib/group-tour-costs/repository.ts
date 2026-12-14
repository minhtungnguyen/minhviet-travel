import type { SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import { isMissingSupplierTable } from '@/lib/suppliers/repository'
import type { GroupTourCost, GroupTourCostInput } from '@/lib/group-tour-costs/schema'

type Row = Record<string, unknown>
const COLUMNS = 'id, tour_id, departure_id, cost_adult, cost_child, cost_infant, cost_single_supplement, commission_note, note, updated_at'
const num = (v: unknown) => (v === null || v === undefined ? undefined : Number(v))
const text = (v: unknown) => (v === null || v === undefined || v === '' ? undefined : String(v))

export function mapCostRow(row: Row): GroupTourCost {
  return {
    id: String(row.id),
    tourId: String(row.tour_id),
    departureId: text(row.departure_id),
    costAdult: num(row.cost_adult),
    costChild: num(row.cost_child),
    costInfant: num(row.cost_infant),
    costSingleSupplement: num(row.cost_single_supplement),
    commissionNote: text(row.commission_note),
    note: text(row.note),
    updatedAt: text(row.updated_at),
  }
}

/** Staff-only table; RLS (policies/0034) allows group_tour.cost.read / .update only. */
export class GroupTourCostRepository {
  // group_tour_costs is not in the generated types until migration 0052 runs.
  private readonly client: SupabaseClient
  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.client = client as unknown as SupabaseClient
  }

  /** null = table not created yet (before migration 0052). */
  async list(tourId: string): Promise<GroupTourCost[] | null> {
    const { data, error } = await this.client.from('group_tour_costs').select(COLUMNS).eq('tour_id', tourId)
    if (isMissingSupplierTable(error)) return null
    if (error) throw mapDatabaseError(error, 'GroupTourCost')
    return ((data ?? []) as Row[]).map(mapCostRow)
  }

  /** One row per (tour, departure) or per tour default: update if present, else insert. */
  async save(tourId: string, input: GroupTourCostInput, userId: string): Promise<string> {
    const row = {
      cost_adult: input.costAdult ?? null,
      cost_child: input.costChild ?? null,
      cost_infant: input.costInfant ?? null,
      cost_single_supplement: input.costSingleSupplement ?? null,
      commission_note: input.commissionNote ?? null,
      note: input.note ?? null,
      updated_by: userId,
    }
    let query = this.client.from('group_tour_costs').select('id').eq('tour_id', tourId)
    query = input.departureId ? query.eq('departure_id', input.departureId) : query.is('departure_id', null)
    const { data: found, error: findError } = await query.maybeSingle()
    if (findError) throw mapDatabaseError(findError, 'GroupTourCost')
    if (found) {
      const { error } = await this.client.from('group_tour_costs').update(row).eq('id', (found as Row).id)
      if (error) throw mapDatabaseError(error, 'GroupTourCost')
      return String((found as Row).id)
    }
    const { data, error } = await this.client
      .from('group_tour_costs')
      .insert({ ...row, tour_id: tourId, departure_id: input.departureId ?? null })
      .select('id')
      .single()
    if (error) throw mapDatabaseError(error, 'GroupTourCost')
    return String((data as Row).id)
  }
}
