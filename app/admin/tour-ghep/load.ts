import 'server-only'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { GroupTourService } from '@/modules/group-tours/application/group-tour.service'
import { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import { SupplierRepository } from '@/lib/suppliers/repository'
import { SupplierService } from '@/lib/suppliers/service'
import { GroupTourCostRepository } from '@/lib/group-tour-costs/repository'
import { GroupTourCostService } from '@/lib/group-tour-costs/service'
import { PickupRepository } from '@/lib/group-tour-pickups/repository'
import { PickupService } from '@/lib/group-tour-pickups/service'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { PriceSheetStore } from '@/lib/supplier-sheets/store'
import { loadSharedCountries } from '@/lib/countries/load'
import type { ActorContext } from '@/shared/auth/guards'
import type { SupplierOption } from '@/components/admin/group-tours/pricing-policy-editor'

/** Shared by the admin tour ghép pages: session client + service + the main website. */
export async function loadGroupTourAdmin(websiteIdParam?: string) {
  const supabase = await getServerSupabaseClient()
  const { data: websites } = await supabase.from('websites').select('id, name, domain').is('deleted_at', null).order('created_at')
  const websiteId = websiteIdParam ?? websites?.find((w) => w.domain === 'minhviettravel.com')?.id ?? websites?.[0]?.id
  const service = new GroupTourService(new GroupTourRepository(supabase), supabase, recordAuditLog)
  return { service, websites: websites ?? [], websiteId }
}

/** True when the error means "the group_tours tables are not on this database yet". */
export function isMissingTable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return /unexpected database error|does not exist|schema cache/i.test(message)
}

/** Suppliers for the tour form and the list filter; null when this person may not pick one. */
export async function loadTourSuppliers(actor: ActorContext, websiteId: string): Promise<SupplierOption[] | null> {
  if (!SupplierService.canPick(actor)) return null
  const list = (await new SupplierRepository(await getServerSupabaseClient()).list(websiteId)) ?? []
  // "DSV · Di Sản Việt" everywhere (chuẩn hóa 15/12/2026): the picker shows code · this name.
  return list.map((s) => ({ id: s.id, code: s.code, fullName: s.shortName || s.fullName, status: s.status }))
}

/**
 * Extra props for the tour form (migration 0052): whether the new columns
 * exist yet, and the suppliers the person may pick from (supplier.read).
 */
export async function loadTourFormExtras(actor: ActorContext, websiteId: string) {
  const supabase = await getServerSupabaseClient()
  const repository = new GroupTourRepository(supabase)
  const pricingReady = await repository.pricingColumnsReady()
  const visaReady = pricingReady && (await repository.visaColumnsReady())
  // Picking a supplier for a tour needs supplier.read / supplier.manage (DB guard, policies/0034);
  // the hồ sơ permissions of seed 0054 only show the supplier list.
  const canPickSupplier = pricingReady && SupplierService.canPick(actor)
  const suppliers = (canPickSupplier && (await loadTourSuppliers(actor, websiteId))) || []
  return { pricingReady, visaReady, canPickSupplier, suppliers, sharedCountries: await loadSharedCountries(supabase) }
}

/** Giá vốn rows for the edit page, or null when the person may not see them or the table is not there yet. */
export async function loadTourCosts(actor: ActorContext, tourId: string) {
  if (!GroupTourCostService.canRead(actor)) return null
  const supabase = await getServerSupabaseClient()
  const rows = await new GroupTourCostService(new GroupTourCostRepository(supabase), recordAuditLog).list(actor, tourId)
  if (!rows) return null
  return { rows, canUpdate: GroupTourCostService.canUpdate(actor) }
}

/** Điểm đón of one tour, the shared catalogue, and giá vốn theo điểm đón when the person may see it. null before migration 0062. */
export async function loadTourPickups(actor: ActorContext, websiteId: string, tourId: string) {
  const repository = new PickupRepository(await getServerSupabaseClient())
  const catalogue = await repository.catalogue(websiteId)
  if (!catalogue) return null
  const pickups = await repository.listForTour(tourId)
  const costs = PickupService.canReadCosts(actor) ? await repository.listCosts(pickups.map((p) => p.id)) : null
  return { ...catalogue, pickups, costs }
}

/** Seats told by the supplier's table (staff with group_tour.read, RLS of policies/0052). An extra: a failed read hides the panel. */
export async function loadTourSeats(tourId: string) {
  const rows = await new PriceSheetStore(await getServerSupabaseClient()).tourSeats(tourId, todayInVietnam()).catch((error: unknown) => {
    console.error('[tour-ghep] seats not read:', error instanceof Error ? error.message : error)
    return []
  })
  return { rows, now: Date.now() }
}
