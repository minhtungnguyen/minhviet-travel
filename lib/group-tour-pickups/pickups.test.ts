import { describe, expect, it, vi } from 'vitest'
import type { ActorContext } from '@/shared/auth/guards'
import { tourCompleteness } from '@/lib/group-tours/completeness'
import { mapPickupRow } from '@/lib/group-tour-pickups/repository'
import { needsPickupWork, pickupGaps, pickupInputSchema, pickupPriceText, pickupTimeText, summarizePickups } from '@/lib/group-tour-pickups/schema'
import { PickupService } from '@/lib/group-tour-pickups/service'

const uuid = (n: number) => `6a000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const [AREA, OTHER_AREA, PLACE, OTHER_PLACE, P1, P2, STRANGER, TOUR, SITE, ORG] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(uuid)
const blank = { areaId: AREA, kind: 'ROUTE', timeMode: 'CONTACT', adjustType: 'CONTACT' } as const

describe('điểm đón: dữ liệu nhập', () => {
  it('accepts a point where nothing is known yet, and lists what is missing', () => {
    const p = pickupInputSchema.parse(blank)
    expect(p).toMatchObject({ dayOffset: 0, adjustUnit: 'PER_GUEST' })
    expect(pickupGaps(p)).toHaveLength(3)
    expect(pickupTimeText(p)).toBe('Liên hệ Minh Việt Travel')
    expect(pickupPriceText(p)).toBe('Liên hệ Minh Việt Travel')
  })
  it('asks for the time or the amount once that choice is made', () => {
    expect(pickupInputSchema.safeParse({ ...blank, timeMode: 'APPROX' }).success).toBe(false)
    expect(pickupInputSchema.safeParse({ ...blank, adjustType: 'DISCOUNT' }).success).toBe(false)
    expect(pickupInputSchema.safeParse({ ...blank, timeMode: 'EXACT', time: '25:00' }).success).toBe(false)
  })
  it('understands the ways staff type a time', () => {
    for (const [typed, stored] of [['5h30', '05:30'], ['5h', '05:00'], ['5:30', '05:30'], ['22.15', '22:15']]) {
      expect(pickupInputSchema.parse({ ...blank, timeMode: 'EXACT', time: typed }).time).toBe(stored)
    }
    expect(pickupInputSchema.safeParse({ ...blank, timeMode: 'EXACT', time: 'sáng sớm' }).success).toBe(false)
  })
  it('drops values left over from an earlier choice', () => {
    const p = pickupInputSchema.parse({ ...blank, adjustType: 'NONE', time: '05:00', amountAdult: 100_000, adjustUnit: 'PER_GROUP' })
    expect(p.time).toBeUndefined()
    expect(p.amountAdult).toBeUndefined()
    expect(p.adjustUnit).toBe('PER_GUEST')
    const group = pickupInputSchema.parse({ ...blank, adjustType: 'SURCHARGE', adjustUnit: 'PER_GROUP', amountAdult: 500_000, amountChild: 1 })
    expect(group.amountChild).toBeUndefined()
    expect(pickupPriceText(group)).toBe('Phụ thu 500.000đ/nhóm')
  })
  it('writes an approximate time and the night before', () => {
    expect(pickupTimeText({ timeMode: 'APPROX', time: '05:00', timeTo: '06:30', dayOffset: 0 })).toBe('Dự kiến 05:00 – 06:30')
    expect(pickupTimeText({ timeMode: 'EXACT', time: '22:00', dayOffset: -1 })).toBe('22:00 đêm trước')
  })
  it('does not ask a place for hotel or guest-address pickups', () => {
    expect(pickupGaps({ kind: 'HOTEL', timeMode: 'EXACT', adjustType: 'NONE' })).toEqual([])
    expect(pickupGaps({ kind: 'CUSTOM', timeMode: 'EXACT', adjustType: 'NONE' })).toEqual([])
  })
  it('reads a database row, seconds removed', () => {
    const row = { id: P1, tour_id: TOUR, area_id: AREA, place_id: null, kind: 'FIXED', time_mode: 'EXACT', pickup_time: '22:00:00', day_offset: -1, adjust_type: 'NONE', adjust_unit: 'PER_GUEST' }
    expect(mapPickupRow(row)).toMatchObject({ id: P1, tourId: TOUR, time: '22:00', dayOffset: -1 })
  })
})

describe('tour còn thiếu điểm đón', () => {
  it('counts a tour without points and a tour with blanks', () => {
    expect(needsPickupWork(undefined)).toBe(true)
    expect(needsPickupWork(summarizePickups([pickupInputSchema.parse(blank)]))).toBe(true)
    expect(needsPickupWork({ total: 2, incomplete: 0 })).toBe(false)
  })
  it('adds a checklist line only where the points are known', () => {
    const tour = { market: 'DOMESTIC', departures: [], itinerary: [] } as unknown as Parameters<typeof tourCompleteness>[0]
    expect(tourCompleteness(tour, '2026-12-27').some((i) => i.key === 'pickups')).toBe(false)
    expect(tourCompleteness({ ...tour, pickups: { total: 3, incomplete: 1 } }, '2026-12-27').find((i) => i.key === 'pickups')?.ok).toBe(false)
  })
})

function setup(permissions: string[], status = 'DRAFT') {
  const actor = {
    userId: uuid(99),
    organizationId: ORG,
    accountStatus: 'ACTIVE',
    roles: [],
    permissions: new Set(permissions),
    websiteIds: [SITE],
  } as unknown as ActorContext
  const stored = [P1, P2].map((id) => ({ ...pickupInputSchema.parse(blank), id, tourId: TOUR }))
  const repository = {
    catalogue: vi.fn().mockResolvedValue({
      areas: [
        { id: AREA, name: 'Hải Dương', slug: 'hai-duong', position: 1, isActive: true },
        { id: OTHER_AREA, name: 'Hà Nội', slug: 'ha-noi', position: 2, isActive: true },
      ],
      places: [
        { id: PLACE, areaId: AREA, kind: 'FIXED', name: 'Ngã tư', isDefault: false, isActive: true },
        { id: OTHER_PLACE, areaId: OTHER_AREA, kind: 'FIXED', name: 'Bến xe', isDefault: false, isActive: true },
      ],
    }),
    listForTour: vi.fn().mockResolvedValue(stored),
    writeForTour: vi.fn(),
    deletePoints: vi.fn(),
    saveArea: vi.fn().mockResolvedValue(AREA),
    savePlace: vi.fn().mockResolvedValue(PLACE),
    usage: vi.fn().mockResolvedValue({ [PLACE]: 2 }),
    saveCost: vi.fn(),
    listCosts: vi.fn().mockResolvedValue([]),
  }
  const audit = vi.fn()
  const single = { data: { brand_id: ORG, brands: { organization_id: ORG } }, error: null }
  const query: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'is']) query[m] = () => query
  query.maybeSingle = query.single = async () => single
  const service = new PickupService(
    repository as never,
    { findById: vi.fn().mockResolvedValue({ id: TOUR, websiteId: SITE, status }) } as never,
    { from: () => query } as never,
    audit,
  )
  return { actor, repository, audit, service }
}

describe('PickupService', () => {
  const manage = ['group_tour.read', 'group_tour.manage']

  it('updates known points, then deletes the ones left out', async () => {
    const { actor, repository, service } = setup(manage)
    await service.saveForTour(actor, TOUR, [{ ...blank, id: P2 }, { ...blank, placeId: PLACE }], 'r')
    expect(repository.writeForTour.mock.calls[0][1]).toHaveLength(2)
    expect(repository.deletePoints).toHaveBeenCalledWith(TOUR, [P1])
    expect(repository.writeForTour.mock.invocationCallOrder[0]).toBeLessThan(repository.deletePoints.mock.invocationCallOrder[0])
  })
  it('refuses a point of another tour, a repeated point and a place outside the area', async () => {
    const { actor, repository, service } = setup(manage)
    await expect(service.saveForTour(actor, TOUR, [{ ...blank, id: STRANGER }], 'r')).rejects.toThrow('Điểm đón 1')
    await expect(service.saveForTour(actor, TOUR, [{ ...blank, id: P1 }, { ...blank, id: P1 }], 'r')).rejects.toThrow('Điểm đón 2')
    await expect(service.saveForTour(actor, TOUR, [{ ...blank, placeId: OTHER_PLACE }], 'r')).rejects.toThrow('không thuộc khu vực')
    expect(repository.writeForTour).not.toHaveBeenCalled()
  })
  it('needs the publish permission when the tour is live', async () => {
    const live = setup(manage, 'PUBLISHED')
    await expect(live.service.saveForTour(live.actor, TOUR, [], 'r')).rejects.toThrow('group_tour.publish')
    const ok = setup([...manage, 'group_tour.publish'], 'PUBLISHED')
    await ok.service.saveForTour(ok.actor, TOUR, [], 'r')
    expect(ok.repository.deletePoints).toHaveBeenCalledWith(TOUR, [P1, P2])
  })
  it('says so when migration 0062 is missing', async () => {
    const { actor, repository, service } = setup(manage)
    repository.catalogue.mockResolvedValue(null)
    await expect(service.saveForTour(actor, TOUR, [], 'r')).rejects.toThrow('0062')
  })
  it('refuses duplicates in the catalogue, whatever the case or accents', async () => {
    const { actor, service } = setup(manage)
    await expect(service.saveArea(actor, SITE, null, { name: 'hải dương' }, 'r')).rejects.toThrow('đã có')
    await expect(service.savePlace(actor, SITE, null, { areaId: AREA, kind: 'FIXED', name: 'NGÃ TƯ' }, 'r')).rejects.toThrow('đã có')
  })
  it('keeps a used place in its area and never suggests a hidden one', async () => {
    const { actor, repository, service } = setup(manage)
    await expect(service.savePlace(actor, SITE, PLACE, { areaId: OTHER_AREA, kind: 'FIXED', name: 'Ngã tư' }, 'r')).rejects.toThrow('không đổi khu vực')
    await service.savePlace(actor, SITE, PLACE, { areaId: AREA, kind: 'FIXED', name: 'Ngã tư', isDefault: true, isActive: false }, 'r')
    expect(repository.savePlace.mock.calls[0][1].isDefault).toBe(false)
  })
  it('locks giá vốn to the cost permissions and keeps numbers out of the audit log', async () => {
    const no = setup([...manage, 'group_tour.publish'])
    await expect(no.service.saveCost(no.actor, TOUR, { pickupId: P1, deltaAdult: -350_000 }, 'r')).rejects.toThrow()
    await expect(no.service.listCosts(no.actor, [P1])).rejects.toThrow('giá vốn')
    const yes = setup(['group_tour.cost.update'])
    await yes.service.saveCost(yes.actor, TOUR, { pickupId: P1, deltaAdult: -350_000 }, 'r')
    expect(JSON.stringify(yes.audit.mock.calls)).not.toContain('350')
    await expect(yes.service.saveCost(yes.actor, TOUR, { pickupId: STRANGER }, 'r')).rejects.toThrow('không thuộc tour')
  })
})
