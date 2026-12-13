import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { CMS_PAGES } from '@/lib/cms/page-registry'
import { flightPageContentSchema, flightPageContentSeed } from '@/lib/flight/flight-page-content'

describe('Vé máy bay: ảnh đầu trang sửa trong Admin → Nội dung trang', () => {
  it('seed is valid and registered as a CMS page', () => {
    expect(flightPageContentSchema.safeParse(flightPageContentSeed).success).toBe(true)
    expect(CMS_PAGES['ve-may-bay'].path).toBe('/ve-may-bay')
  })

  it('first slide is "Chuyến bay trên lòng bàn tay" and at most 5 slides are allowed', () => {
    expect(flightPageContentSeed.hero.slides[0].src).toContain('chuyen-bay-tren-long-ban-tay')
    const six = Array.from({ length: 6 }, () => flightPageContentSeed.hero.slides[0])
    expect(flightPageContentSchema.safeParse({ hero: { ...flightPageContentSeed.hero, slides: six } }).success).toBe(false)
  })

  it('seed images exist in public/', () => {
    for (const img of [...flightPageContentSeed.hero.slides, flightPageContentSeed.hero.insetImage]) {
      expect(existsSync(path.join(process.cwd(), 'public', img.src)), img.src).toBe(true)
    }
  })
})
