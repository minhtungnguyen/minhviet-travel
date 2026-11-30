import { describe, expect, it } from 'vitest'
import { homepageContentSeed } from '@/lib/cms/content/homepage.seed'
import { homepageContentSchema } from '@/lib/cms/schema'
import { aboutPageContentSchema, aboutPageContentSeed } from '@/lib/about/about-page-content'
import { tours } from '@/lib/site-data'
import { formatVerifiedStat } from '@/components/homepage/verified-stat'

/** Brief item 03: only figures Minh Việt confirmed, no stale schedules or prices. */
describe('homepage facts (brief item 03)', () => {
  const home = homepageContentSchema.parse(homepageContentSeed)
  const text = JSON.stringify(homepageContentSeed) + JSON.stringify(aboutPageContentSeed)

  it('seeds still validate', () => {
    expect(() => aboutPageContentSchema.parse(aboutPageContentSeed)).not.toThrow()
  })

  it('shows only confirmed stat values', () => {
    const shown = [home.hero.proofStat, home.enterpriseMice.proofStat, ...home.trustStrip.stats].map((s) => {
      const { main, suffix } = formatVerifiedStat(s)
      return main + suffix
    })
    for (const value of shown) expect(['2013', '50+', '20 – 300', '24/7']).toContain(value)
  })

  it('has no unsourced figures or stories', () => {
    for (const banned of ['10K', '150+', '30+', '1.200', 'liên minh khu công nghiệp', 'hàng chục nghìn', 'AI-first']) {
      expect(text).not.toContain(banned)
    }
  })

  it('never renders 0 or a count-up for a stat', () => {
    for (const s of home.trustStrip.stats) expect(formatVerifiedStat(s).main).not.toBe('0')
  })

  it('carries no invented departures, seats, prices or ratings', () => {
    for (const j of home.featuredJourneys.journeys) {
      expect(j.departures).toEqual([])
      expect(j.priceFrom ?? null).toBeNull()
    }
    for (const d of home.destinations.destinations) expect(d.journeyCount).toBeUndefined()
    for (const t of tours) {
      expect(t).not.toHaveProperty('seats')
      expect(t).not.toHaveProperty('rating')
      expect(t.date ?? '').toBe('')
    }
  })
})

/** Brief item 04: "Hành trình và năng lực Minh Việt Travel". */
describe('homepage journey & capability block (brief item 04)', () => {
  const { brandCenter } = homepageContentSchema.parse(homepageContentSeed)

  it('uses the new title, not "Những việc Minh Việt đã làm"', () => {
    expect(brandCenter.title).toBe('Hành trình và năng lực Minh Việt Travel')
    expect(JSON.stringify(homepageContentSeed)).not.toContain('Những việc Minh Việt đã làm')
  })

  it('shows the leadership message only with text and a signer', () => {
    const leader = brandCenter.leaderMessage
    if (leader.approved) {
      expect(leader.message.trim()).not.toBe('')
      expect(leader.name.trim()).not.toBe('')
    }
  })

  it('never states a number of years', () => {
    expect(JSON.stringify(brandCenter)).not.toMatch(/\d+\s*năm/)
  })
})
