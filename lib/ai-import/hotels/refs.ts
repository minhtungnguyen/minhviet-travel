import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { ShowroomRepository } from '@/modules/showroom/infrastructure/showroom.repository'
import { SupplierRepository } from '@/lib/suppliers/repository'
import type { DuplicateCandidate } from '@/lib/suppliers/duplicates'
import type { AreaRef, ExistingHotelRef } from '@/lib/ai-import/hotels/checks'

/**
 * What the hotel checks compare with: hotels already in Admin, the web
 * areas and the supplier list. Read with the service role by the worker
 * and by the server actions (after their own permission check); only
 * names and ids leave this file, never supplier contacts.
 */
export async function hotelRefs(websiteId: string): Promise<{ hotels: ExistingHotelRef[]; areas: AreaRef[]; suppliers: DuplicateCandidate[] }> {
  const db = getAdminSupabaseClient() as unknown as SupabaseClient
  const showroom = new ShowroomRepository(db as never)
  const [items, areas, suppliers] = await Promise.all([
    showroom.listAll(websiteId, 'HOTEL').catch(() => []),
    showroom.listAreas(websiteId, 'HOTEL').catch(() => []),
    new SupplierRepository(db).list(websiteId).catch(() => null),
  ])
  return {
    hotels: items.map((h) => ({ id: h.id, name: h.name, slug: h.slug, status: h.status, areaId: h.areaId, supplierId: h.supplierId, internalCode: h.internalCode })),
    areas: areas.map((a) => ({ id: a.id, name: a.name, region: a.region })),
    suppliers: (suppliers ?? []).filter((s) => s.status !== 'INACTIVE').map((s) => ({ id: s.id, code: s.code, fullName: s.fullName, shortName: s.shortName, taxCode: s.taxCode })),
  }
}
