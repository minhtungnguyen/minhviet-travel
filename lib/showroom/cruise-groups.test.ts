import { describe, expect, it } from 'vitest'
import { cruiseGroupOf, groupCruises } from '@/lib/showroom/cruise-groups'
import { cruisePageContentSchema, cruisePageContentSeed } from '@/lib/showroom/cruise-page-content'
import { showroomAreasSeed, showroomItemsSeed } from '@/lib/showroom/showroom-seed'

const cruiseAreas = showroomAreasSeed.filter((area) => area.kind === 'CRUISE')
const publishedCruises = showroomItemsSeed.filter((item) => item.kind === 'CRUISE' && item.status === 'PUBLISHED')

describe('cruise groups (brief item 15)', () => {
  it('keeps the 13 ships in 4 sea areas and adds 3 river routes', () => {
    const { sea, river } = groupCruises(cruiseAreas, publishedCruises)
    expect(sea.flatMap((group) => group.items)).toHaveLength(13)
    expect(sea).toHaveLength(4)
    expect(river.map((group) => group.area.name)).toEqual(['Sông Sài Gòn', 'Sông Hàn', 'Sông Hương'])
  })

  it('lists a river route with no ship, but hides an empty bay', () => {
    const { sea, river } = groupCruises(cruiseAreas, publishedCruises)
    expect(river.every((group) => group.items.length === 0)).toBe(true)
    expect(sea.map((group) => group.area.slug)).not.toContain('vinh-bai-tu-long')
  })

  it('treats areas without a group (created before item 15) as sea', () => {
    expect(cruiseGroupOf({ region: undefined })).toBe('SEA')
    expect(cruiseGroupOf({ region: 'Biển & vịnh' })).toBe('SEA')
    expect(cruiseGroupOf({ region: ' sông ' })).toBe('RIVER')
  })

  it('a ship added to a river route moves under the river group', () => {
    const han = cruiseAreas.find((area) => area.slug === 'song-han')!
    const ship = { ...publishedCruises[0], id: 'x', slug: 'tau-song-han', areaId: han.id }
    const { river } = groupCruises(cruiseAreas, [...publishedCruises, ship])
    expect(river.find((group) => group.area.slug === 'song-han')?.items.map((item) => item.slug)).toEqual(['tau-song-han'])
  })

  it('river areas carry no ship name, schedule or price', () => {
    const text = JSON.stringify(cruiseAreas.filter((area) => cruiseGroupOf(area) === 'RIVER')).toLowerCase()
    expect(text).not.toMatch(/\bvnd\b|₫|\bđồng\b|\bgiá\b|\busd\b|\d{1,2}:\d{2}|\d{1,2}h\d{2}/)
  })
})

describe('Du thuyền page CMS seed', () => {
  it('passes its own schema', () => {
    expect(cruisePageContentSchema.safeParse(cruisePageContentSeed).success).toBe(true)
  })
})
