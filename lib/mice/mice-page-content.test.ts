import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { micePageContentSchema, micePageContentSeed as seed } from '@/lib/mice/mice-page-content'
import { miceLandingContentSeed as legacy } from '@/lib/mice/mice-data'
import { toMiceLandingContent } from '@/lib/mice/mice-landing-adapter'
import { CMS_PAGES } from '@/lib/cms/page-registry'

describe('MICE CMS content (brief mục 16, đợt 2)', () => {
  it('seed is valid and registered for Admin', () => {
    expect(() => micePageContentSchema.parse(seed)).not.toThrow()
    expect(CMS_PAGES.mice.seed).toBe(seed)
  })

  it('renders exactly the same text as the old hardcoded page', () => {
    const out = toMiceLandingContent(seed)
    expect(out.hero).toEqual(legacy.hero)
    expect(out.seo.title).toBe(legacy.seo.title)
    expect(out.seo.description).toBe(legacy.seo.description)
    const pick = <T, K extends keyof T>(xs: T[], keys: K[]) => xs.map((x) => Object.fromEntries(keys.map((k) => [k, x[k]])))
    expect(pick(out.objectives, ['title', 'description'])).toEqual(pick(legacy.objectives, ['title', 'description']))
    const sk = ['type', 'displayName', 'termEn', 'objective', 'audienceFit', 'applications', 'typicalComponents', 'ctaLabel', 'coverImage'] as const
    expect(pick(out.solutions, [...sk])).toEqual(pick(legacy.solutions, [...sk]))
    expect(out.benefitCategories.map((c) => [c.title, c.benefits.map((b) => b.label)])).toEqual(
      legacy.benefitCategories.map((c) => [c.title, c.benefits.map((b) => b.label)]),
    )
    expect(pick(out.process, ['title', 'description', 'outputs'])).toEqual(pick(legacy.process, ['title', 'description', 'outputs']))
    expect(out.componentGroups.map((g) => [g.label, g.items])).toEqual(legacy.componentGroups.map((g) => [g.label, g.items]))
    const ik = ['title', 'subtitle', 'programType', 'durationLabel', 'keyComponents', 'coverImage'] as const
    expect(pick(out.programIdeas, [...ik])).toEqual(pick(legacy.programIdeas, [...ik]))
    expect(pick(out.mediaItems, ['title', 'coverImage'])).toEqual(pick(legacy.mediaItems, ['title', 'coverImage']))
    expect(pick(out.faqs, ['question', 'answer'])).toEqual(pick(legacy.faqs, ['question', 'answer']))
    expect(out.finalCta).toMatchObject(legacy.finalCta)
    expect(out.finalCta.image?.src).toMatch(/^\/images\//)
    expect(out.finalCta.eyebrow).toBeTruthy()
  })

  it('only uses image files that exist', () => {
    const srcs = [
      seed.hero.image.src,
      ...seed.solutions.items.map((s) => s.image.src),
      ...seed.programIdeas.items.map((p) => p.image.src),
      ...seed.media.items.map((m) => m.image.src),
    ]
    for (const src of srcs) expect(existsSync(join(process.cwd(), 'public', src)), src).toBe(true)
  })
})
