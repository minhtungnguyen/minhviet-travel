import { describe, expect, it } from 'vitest'
import { brandCoverContentSchema, brandCoverContentSeed, type BrandCoverPhoto } from '@/lib/brand-cover/cover-content'
import { chooseCoverPhoto, coverDate, coverPath, coverPhotoOfPath, findPhotoByKey, normalizePlace, parseCoverFile, photoKey, placeLabels, titleFontSize } from '@/lib/brand-cover/cover'

const ID = '0b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
const lanHa = (n: number): BrandCoverPhoto => ({ src: `/images/anh-bia/lan-ha-${n}.webp`, alt: '', place: 'Cát Bà – Lan Hạ' })
const ninhBinh: BrandCoverPhoto = { src: '/images/anh-bia/ninh-binh.webp', alt: '', place: 'Ninh Bình' }
const chung: BrandCoverPhoto = { src: '/images/anh-bia/ho-chieu.webp', alt: '', place: 'Chung' }

describe('brand cover', () => {
  it('seed is valid', () => {
    expect(() => brandCoverContentSchema.parse(brandCoverContentSeed)).not.toThrow()
  })

  it('builds and parses cover paths', () => {
    expect(coverPath(ID, null)).toBe(`/anh-bia/${ID}/ban-tin.jpg`)
    const p = coverPath(ID, ninhBinh)
    expect(p).toMatch(/^\/anh-bia\/[0-9a-f-]{36}\/[0-9a-f]{10}\.jpg$/)
    // must also pass the article cover path rule (sitePathSchema + DB check)
    expect(p).toMatch(/^\/(?!\/)[A-Za-z0-9._/-]+$/)
    expect(coverPhotoOfPath(p)).toBe(photoKey(ninhBinh.src))
    expect(coverPhotoOfPath('/images/x.jpg')).toBeNull()
    expect(parseCoverFile(ID, 'ban-tin.jpg')).toEqual({ articleId: ID, photo: 'ban-tin' })
    expect(parseCoverFile('nope', 'ban-tin.jpg')).toBeNull()
    expect(parseCoverFile(ID, '../x.jpg')).toBeNull()
    expect(findPhotoByKey([ninhBinh, chung], photoKey(chung.src))).toBe(chung)
  })

  it('uses a photo only for the exact place (owner rule)', () => {
    const photos = [lanHa(1), ninhBinh, chung]
    expect(chooseCoverPhoto(photos, 'Ninh Bình').photo).toBe(ninhBinh)
    expect(chooseCoverPhoto(photos, 'ninh binh').photo).toBe(ninhBinh)
    // Lan Hạ photo never goes on another place's story
    const other = chooseCoverPhoto([lanHa(1)], 'Ninh Bình')
    expect(other).toEqual({ photo: null, reason: 'no_place_photo' })
    expect(chooseCoverPhoto(photos, 'Hạ Long').photo).toBeNull()
    // no place → "Chung" photos, else Bản tin
    expect(chooseCoverPhoto(photos, null)).toEqual({ photo: chung, reason: 'general' })
    expect(chooseCoverPhoto([lanHa(1)], null)).toEqual({ photo: null, reason: 'no_place' })
  })

  it('prefers the least used photo of a place', () => {
    const photos = [lanHa(1), lanHa(2)]
    expect(chooseCoverPhoto(photos, 'Cát Bà – Lan Hạ').photo).toBe(photos[0])
    expect(chooseCoverPhoto(photos, 'Cát Bà – Lan Hạ', { [photoKey(photos[0].src)]: 2 }).photo).toBe(photos[1])
  })

  it('lists place labels once, without Chung or empty', () => {
    expect(placeLabels([lanHa(1), lanHa(2), ninhBinh, chung, { src: '/x', alt: '', place: '' }])).toEqual(['Cát Bà – Lan Hạ', 'Ninh Bình'])
    expect(normalizePlace('Cát Bà – Lan Hạ')).toBe('cat ba lan ha')
  })

  it('formats date in Vietnam time and sizes titles', () => {
    expect(coverDate('2026-12-21T18:30:00Z')).toBe('22/12/2026')
    expect(titleFontSize('x'.repeat(40), false)).toBeGreaterThan(titleFontSize('x'.repeat(110), false))
  })
})
