import 'server-only'
import { getGroupTours } from '@/lib/group-tours/repository'
import { getShowroom } from '@/lib/showroom/showroom-repository'
import { getScheduledCombos } from '@/lib/scheduled-combos/public'
import { comboEntry, showroomEntry, tourEntry, type CatalogEntry } from '@/lib/sales-assistant/catalog'

/**
 * Everything on sale on the website right now, read the same way the public
 * pages read it (anonymous, published only). When the tour table cannot be
 * read those pages fall back to an old copy in the code; a message to a
 * customer must never carry an old price, so here that is an error.
 */
export async function loadCatalog(): Promise<CatalogEntry[]> {
  const [abroad, home, hotels, cruises, combos] = await Promise.all([getGroupTours('INTERNATIONAL'), getGroupTours('DOMESTIC'), getShowroom('HOTEL'), getShowroom('CRUISE'), getScheduledCombos().catch(() => [])])
  if (abroad.source !== 'database' || home.source !== 'database') throw new Error('Chưa đọc được giá tour mới nhất từ hệ thống. Bấm thử lại sau ít phút.')
  return [
    ...[...abroad.tours, ...home.tours].map(tourEntry),
    ...[hotels, cruises].flatMap((s) => (s.source === 'database' ? s.items.map((i) => showroomEntry(i, s.areas.find((a) => a.id === i.areaId))) : [])),
    ...combos.map(comboEntry),
  ]
}
