import { describe, expect, it } from 'vitest'
import { visaPageContentSchema, visaPageContentSeed } from '@/lib/visa/visa-page-content'

describe('visa page content', () => {
  it('ships a seed that passes its own schema', () => {
    expect(visaPageContentSchema.safeParse(visaPageContentSeed).success).toBe(true)
  })

  it('gives every featured country without a photo a known header colour', () => {
    for (const country of visaPageContentSeed.countries.items) {
      if (!country.image) expect(country.tint, country.name).toBeDefined()
    }
  })

  it('rejects a section that would break the layout', () => {
    const broken = { ...visaPageContentSeed, hero: { ...visaPageContentSeed.hero, photos: visaPageContentSeed.hero.photos.slice(0, 2) } }
    expect(visaPageContentSchema.safeParse(broken).success).toBe(false)
  })
})
