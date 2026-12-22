import { describe, expect, it } from 'vitest'
import { homepageContentSeed } from '@/lib/cms/content/homepage.seed'
import { homepageContentSchema } from '@/lib/cms/schema'
import { applyHomepageOverrides } from '@/lib/cms/homepage-overrides'

const seed = homepageContentSchema.parse(homepageContentSeed)

describe('applyHomepageOverrides', () => {
  it('returns the seed unchanged when there are no sections', () => {
    const result = applyHomepageOverrides(seed, [])
    expect(result.content).toEqual(seed)
    expect(result.applied).toEqual([])
    expect(result.rejected).toEqual([])
  })

  it('deep-merges a partial block config onto the matching seed slice', () => {
    const result = applyHomepageOverrides(seed, [
      { sectionKey: 'hero', blocks: [{ config: { headline: 'Tiêu đề mới', primaryCta: { label: 'Liên hệ' } } }] },
    ])
    expect(result.applied).toEqual(['hero'])
    expect(result.content.hero.headline).toBe('Tiêu đề mới')
    expect(result.content.hero.primaryCta).toEqual({ label: 'Liên hệ', href: seed.hero.primaryCta.href })
    expect(result.content.hero.subhead).toBe(seed.hero.subhead)
    expect(result.content.trustStrip).toEqual(seed.trustStrip)
  })

  it('matches section keys regardless of case, dashes and underscores', () => {
    const result = applyHomepageOverrides(seed, [
      { sectionKey: 'trust-strip', blocks: [{ config: { eyebrow: 'A' } }] },
      { sectionKey: 'FINAL_CTA', blocks: [{ config: { phone: '0900000000' } }] },
    ])
    expect(result.applied).toEqual(['trustStrip', 'finalCta'])
    expect(result.content.trustStrip.eyebrow).toBe('A')
    expect(result.content.finalCta.phone).toBe('0900000000')
  })

  it('merges several blocks of one section in order, later blocks winning', () => {
    const result = applyHomepageOverrides(seed, [
      { sectionKey: 'hero', blocks: [{ config: { headline: 'Một', eyebrow: 'E' } }, { config: { headline: 'Hai' } }] },
    ])
    expect(result.content.hero.headline).toBe('Hai')
    expect(result.content.hero.eyebrow).toBe('E')
  })

  it('replaces arrays whole instead of merging them index by index', () => {
    const result = applyHomepageOverrides(seed, [
      { sectionKey: 'enterpriseMice', blocks: [{ config: { process: ['Bước duy nhất'] } }] },
    ])
    expect(result.content.enterpriseMice.process).toEqual(['Bước duy nhất'])
  })

  it('keeps the seed slice when the merged result fails validation', () => {
    const result = applyHomepageOverrides(seed, [{ sectionKey: 'hero', blocks: [{ config: { headline: '' } }] }])
    expect(result.content.hero).toEqual(seed.hero)
    expect(result.applied).toEqual([])
    expect(result.rejected).toHaveLength(1)
    expect(result.rejected[0].sectionKey).toBe('hero')
  })

  it('reports unknown section keys and leaves content untouched', () => {
    const result = applyHomepageOverrides(seed, [{ sectionKey: 'not-a-section', blocks: [{ config: { x: 1 } }] }])
    expect(result.content).toEqual(seed)
    expect(result.rejected[0].sectionKey).toBe('not-a-section')
  })

  it('ignores prototype-polluting keys', () => {
    const config = JSON.parse('{"__proto__": {"polluted": true}, "headline": "OK"}') as Record<string, unknown>
    const result = applyHomepageOverrides(seed, [{ sectionKey: 'hero', blocks: [{ config }] }])
    expect(result.content.hero.headline).toBe('OK')
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('does not mutate the seed object', () => {
    const before = structuredClone(seed)
    applyHomepageOverrides(seed, [{ sectionKey: 'hero', blocks: [{ config: { headline: 'X' } }] }])
    expect(seed).toEqual(before)
  })

  it('keeps the DB seed hero block identical to the visible headline', () => {
    // Mirrors database/seeds/0005_cms_navigation_forms_seo.sql
    const result = applyHomepageOverrides(seed, [
      { sectionKey: 'hero', blocks: [{ config: { headline: seed.hero.headline, headlineAccent: seed.hero.headlineAccent } }] },
    ])
    expect(result.content).toEqual(seed)
  })

  it('hero scenes: photo-only is fine, a non-mp4 or script link keeps the default', () => {
    const image = { src: '/images/hero/ninh-binh.jpg', alt: 'Ninh Bình' }
    const ok = applyHomepageOverrides(seed, [{ sectionKey: 'hero', blocks: [{ config: { scenes: [{ image }] } }] }])
    expect(ok.content.hero.scenes).toEqual([{ image }])
    for (const video of ['javascript:alert(1).mp4', '//evil.example/a.mp4', '/videos/a.mov']) {
      const bad = applyHomepageOverrides(seed, [{ sectionKey: 'hero', blocks: [{ config: { scenes: [{ image, video }] } }] }])
      expect(bad.content.hero.scenes).toEqual(seed.hero.scenes)
    }
  })

  it('search title and description fit Google and name the service and the city', () => {
    expect(seed.seo.title.length).toBeLessThanOrEqual(60)
    expect(seed.seo.description.length).toBeLessThanOrEqual(160)
    for (const text of [seed.seo.title, seed.seo.description]) expect(text).toMatch(/tour.*Hải Phòng|Hải Phòng.*tour/i)
  })
})
