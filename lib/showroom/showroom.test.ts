import { describe, expect, it } from 'vitest'
import { showroomAreaSchema, showroomItemSchema } from '@/modules/showroom/schemas/showroom.schema'
import { showroomAreasSeed, showroomItemsSeed } from '@/lib/showroom/showroom-seed'
import {
  formatGallery,
  formatItinerary,
  formatRoomTypes,
  parseFacts,
  parseGallery,
  parseItinerary,
  parseRoomTypes,
  parseSources,
  slugify,
} from '@/lib/showroom/showroom-form-codec'
import { mapItemRow } from '@/modules/showroom/infrastructure/showroom.repository'

describe('showroom seed', () => {
  it('every area and item passes the schema', () => {
    for (const area of showroomAreasSeed) expect(showroomAreaSchema.safeParse(area).success).toBe(true)
    for (const item of showroomItemsSeed) expect(showroomItemSchema.safeParse(item).success).toBe(true)
  })

  it('every item points at an area of the same kind, slugs are unique per kind', () => {
    for (const item of showroomItemsSeed) {
      const area = showroomAreasSeed.find((candidate) => candidate.id === item.areaId)
      expect(area?.kind).toBe(item.kind)
    }
    const keys = showroomItemsSeed.map((item) => `${item.kind}:${item.slug}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('never contains a price', () => {
    const text = JSON.stringify(showroomItemsSeed).toLowerCase()
    expect(text).not.toMatch(/\bvnd\b|₫|\bđồng\b|\bgiá từ\b|\busd\b/)
  })

  it('has the four cruises and two hotels asked for', () => {
    const names = showroomItemsSeed.map((item) => item.name)
    expect(names).toEqual(
      expect.arrayContaining(['Ambassador Cruise I', 'Ambassador Signature', 'Halora Nova Cruise', 'Halora Elys', 'Catba Dream Cruise', 'Panorama Cát Bà', 'Flamingo Cát Bà Beach Resort', 'Vinpearl Resort & Spa Hạ Long']),
    )
  })
})

describe('admin form codec', () => {
  it('parses line-based fields', () => {
    expect(parseFacts('Số cabin: 46\nsai dòng\nHạ thủy : 2018')).toEqual([
      { label: 'Số cabin', value: '46' },
      { label: 'Hạ thủy', value: '2018' },
    ])
    expect(parseRoomTypes('Deluxe | 30 m² | Tầng 1\nSuite')).toEqual([
      { name: 'Deluxe', size: '30 m²', description: 'Tầng 1' },
      { name: 'Suite', size: undefined, description: undefined },
    ])
    expect(parseSources('Vinpearl | https://vinpearl.com\nkhông url')).toEqual([{ label: 'Vinpearl', url: 'https://vinpearl.com' }])
    expect(parseGallery('/a.jpg | Tàu', true)).toEqual([{ src: '/a.jpg', alt: 'Tàu', credit: undefined, illustrative: true }])
  })

  it('round-trips the seed through format → parse', () => {
    for (const item of showroomItemsSeed) {
      expect(parseRoomTypes(formatRoomTypes(item.roomTypes))).toEqual(item.roomTypes.map((r) => ({ name: r.name, size: r.size, description: r.description })))
      expect(parseItinerary(formatItinerary(item.itinerary))).toEqual(item.itinerary.map((s) => ({ title: s.title, description: s.description })))
      expect(parseGallery(formatGallery(item.gallery), true).map((g) => g.src)).toEqual(item.gallery.map((g) => g.src))
    }
  })

  it('slugifies Vietnamese names', () => {
    expect(slugify('Vinpearl Resort & Spa Hạ Long')).toBe('vinpearl-resort-spa-ha-long')
    expect(slugify('Đảo Rều')).toBe('dao-reu')
  })
})

describe('database row mapping', () => {
  it('maps a snake_case row and skips an invalid one', () => {
    const seed = showroomItemsSeed[0]
    const row = {
      id: seed.id, kind: seed.kind, area_id: seed.areaId, slug: seed.slug, name: seed.name, tagline: null,
      summary: seed.summary, description: null, class_label: null, facts: seed.facts, amenities: seed.amenities,
      room_types: seed.roomTypes, itinerary: seed.itinerary, location: seed.location, gallery: seed.gallery,
      sources: seed.sources, is_featured: true, position: 1, status: 'PUBLISHED', seo_title: null, seo_description: null,
    }
    expect(mapItemRow(row)?.slug).toBe(seed.slug)
    expect(mapItemRow({ ...row, slug: 'Có Dấu' })).toBeNull()
  })
})

describe('editorial content', () => {
  it('only suggests items that exist and never mentions a price figure', async () => {
    const { SHOWROOM_EDITORIAL } = await import('@/lib/showroom/showroom-content')
    for (const editorial of Object.values(SHOWROOM_EDITORIAL)) {
      for (const audience of editorial.audiences) {
        if (audience.suggestSlug) expect(showroomItemsSeed.some((item) => item.slug === audience.suggestSlug)).toBe(true)
      }
      expect(JSON.stringify(editorial)).not.toMatch(/\d[\d.,]*\s*(?:đồng|vnd|usd|triệu|đ(?!\p{L}))/iu)
    }
  })
})
