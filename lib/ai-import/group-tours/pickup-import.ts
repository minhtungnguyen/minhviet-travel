import type { ActorContext } from '@/shared/auth/guards'
import type { PickupService } from '@/lib/group-tour-pickups/service'
import type { PickupRepository } from '@/lib/group-tour-pickups/repository'
import type { PickupInput } from '@/lib/group-tour-pickups/schema'
import type { AiTour } from '@/lib/ai-import/group-tours/ai-schema'
import { matchArea, matchPlace, resolvePickups } from '@/lib/ai-import/group-tours/pickups'

export type PickupImportResult = { status: 'saved' | 'kept' | 'none' | 'not_ready'; expected: number; saved: number; message: string }

type Service = Pick<PickupService, 'saveForTour' | 'saveArea' | 'savePlace'>
type Repository = Pick<PickupRepository, 'catalogue' | 'listForTour'>

/**
 * Saves the approved points on the tour just imported. New areas and places go
 * into the shared catalogue first (the reviewer saw them flagged). A tour that
 * already has points keeps them: an import never overwrites what staff typed.
 */
export async function importPickups(
  deps: { service: Service; repository: Repository },
  actor: ActorContext,
  websiteId: string,
  tourId: string,
  tour: AiTour,
  requestId: string,
): Promise<PickupImportResult> {
  const points = resolvePickups(tour).filter((p) => p.area.length >= 2)
  const done = (status: PickupImportResult['status'], message = '', saved = 0): PickupImportResult => ({ status, expected: points.length, saved, message })
  if (!points.length) return done('none')
  const found = await deps.repository.catalogue(websiteId)
  if (!found) return done('not_ready', 'Chưa lưu điểm đón: máy chủ chưa có bảng điểm đón (SQL 0062).')
  const existing = await deps.repository.listForTour(tourId)
  if (existing.length) return done('kept', `Tour đã có ${existing.length} điểm đón nhập từ trước nên giữ nguyên, không ghi đè.`)

  const catalogue = {
    areas: found.areas.map((a) => ({ id: a.id, name: a.name })),
    places: found.places.map((p) => ({ id: p.id, areaId: p.areaId, name: p.name })),
  }
  const added: string[] = []
  const list: PickupInput[] = []
  for (const { area: areaName, place: placeName, source, fullPrice, basePrice, problems, ...point } of points) {
    // Only for the review screen, not saved.
    void [source, fullPrice, basePrice, problems]
    let area = matchArea(areaName, catalogue)
    if (!area) {
      area = { id: await deps.service.saveArea(actor, websiteId, null, { name: areaName, position: 1000 }, requestId), name: areaName }
      catalogue.areas.push(area)
      added.push(areaName)
    }
    let place = placeName && placeName.length >= 2 ? matchPlace(placeName, area.id, catalogue) : undefined
    if (!place && placeName && placeName.length >= 2) {
      place = { id: await deps.service.savePlace(actor, websiteId, null, { areaId: area.id, kind: point.kind, name: placeName }, requestId), areaId: area.id, name: placeName }
      catalogue.places.push(place)
      added.push(placeName)
    }
    list.push({ ...point, areaId: area.id, placeId: place?.id })
  }
  await deps.service.saveForTour(actor, tourId, list, requestId)
  const saved = (await deps.repository.listForTour(tourId)).length
  return done('saved', `Đã lưu ${saved} điểm đón${added.length ? ` (thêm vào danh mục: ${added.join(', ')})` : ''}.`, saved)
}
