import 'server-only'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { ShowroomService } from '@/modules/showroom/application/showroom.service'
import { ShowroomRepository } from '@/modules/showroom/infrastructure/showroom.repository'
import { SupplierRepository } from '@/lib/suppliers/repository'
import { SupplierService } from '@/lib/suppliers/service'
import type { ActorContext } from '@/shared/auth/guards'
import type { SupplierPick } from '@/components/admin/showroom/hotel-spec-editor'

/** Shared by the admin showroom pages: session client + service + the website list. */
export async function loadShowroomAdmin(websiteIdParam?: string) {
  const supabase = await getServerSupabaseClient()
  const { data: websites } = await supabase.from('websites').select('id, name, domain').is('deleted_at', null).order('created_at')
  const websiteId = websiteIdParam ?? websites?.find((w) => w.domain === 'minhviettravel.com')?.id ?? websites?.[0]?.id
  const service = new ShowroomService(new ShowroomRepository(supabase), supabase, recordAuditLog)
  return { service, websites: websites ?? [], websiteId }
}

/** True when the error means "the showroom tables are not on this database yet". */
export function isMissingTable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return /unexpected database error|does not exist|schema cache/i.test(message)
}

/**
 * Suppliers a hotel can be linked to. Picking one needs supplier.read /
 * supplier.manage (DB guard showroom_items_guard_supplier, policies/0036);
 * hotel-service suppliers first, "DSV · Di Sản Việt" like the tour form.
 */
export async function loadHotelSupplierPicks(actor: ActorContext, websiteId: string): Promise<{ canPickSupplier: boolean; suppliers: SupplierPick[] }> {
  if (!SupplierService.canPick(actor)) return { canPickSupplier: false, suppliers: [] }
  try {
    const supabase = await getServerSupabaseClient()
    const list = (await new SupplierRepository(supabase).list(websiteId)) ?? []
    const isHotel = (types: readonly string[] | undefined) => (types ?? []).includes('HOTEL')
    const suppliers = [...list]
      .sort((a, b) => Number(isHotel(b.serviceTypes)) - Number(isHotel(a.serviceTypes)) || a.code.localeCompare(b.code))
      .map((s) => ({ id: s.id, code: s.code, name: s.shortName || s.fullName, status: s.status }))
    return { canPickSupplier: true, suppliers }
  } catch (error) {
    console.error('[showroom] could not load suppliers', error)
    return { canPickSupplier: false, suppliers: [] }
  }
}
