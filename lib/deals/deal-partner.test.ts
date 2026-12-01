import { describe, expect, it } from 'vitest'
import { SEED_PARTNER_DEALS } from '@/lib/deals/deal-partner-seed'
import { SEED_DEALS } from '@/lib/deals/deal-seed'
import { splitBySource } from '@/lib/deals/deal-source'
import { dealState } from '@/lib/deals/deal-status'
import { DEFAULT_DEAL_LANDING, PARTNER_SEGMENTS } from '@/lib/deals/deal-config'
import { dealLandingSchema, dealSchema, PARTNER_SEGMENT_KEYS } from '@/modules/content/schemas/deal.schema'

const base = {
  group: 'khac',
  badge: 'Quà tặng',
  endsAt: '2027-03-31T16:59:00.000Z',
  highlights: ['Một quyền lợi'],
  conditions: ['Một điều kiện'],
}
const partner = { name: 'Đối tác A', segment: 'doanh-nghiep-doan-the', audience: 'Doanh nghiệp', howToClaim: ['Nhắn Zalo'] }

describe('partner offers (brief item 14)', () => {
  it('accepts a complete partner offer and keeps old Minh Việt deals valid', () => {
    expect(dealSchema.safeParse({ ...base, partner }).success).toBe(true)
    expect(dealSchema.safeParse({ ...base }).success).toBe(true)
  })

  it('requires benefit, conditions, audience and how-to-claim for a partner offer', () => {
    expect(dealSchema.safeParse({ ...base, highlights: [], partner }).success).toBe(false)
    expect(dealSchema.safeParse({ ...base, conditions: [], partner }).success).toBe(false)
    expect(dealSchema.safeParse({ ...base, partner: { ...partner, audience: '' } }).success).toBe(false)
    expect(dealSchema.safeParse({ ...base, partner: { ...partner, howToClaim: [] } }).success).toBe(false)
    expect(dealSchema.safeParse({ ...base, partner: { ...partner, logo: 'https://evil.example/x.png' } }).success).toBe(false)
  })

  it('every segment has a label', () => {
    expect(PARTNER_SEGMENTS.map((s) => s.key).sort()).toEqual([...PARTNER_SEGMENT_KEYS].sort())
  })

  it('sample partner cards are valid, marked as samples, use the voucher pictures and invent no benefit', () => {
    for (const seed of SEED_PARTNER_DEALS) {
      const parsed = dealSchema.safeParse(seed.deal)
      expect(parsed.success, seed.slug).toBe(true)
      expect(seed.deal.isSample).toBe(true)
      expect(seed.deal.partner).toBeDefined()
      // FDI Work wording is copied from its printed voucher; the others stay placeholders.
      if (seed.deal.partner?.name !== 'FDI Work') for (const line of [...seed.deal.highlights, ...seed.deal.conditions]) expect(line.startsWith('['), line).toBe(true)
      expect(seed.coverImagePath.startsWith('/images/uu-dai-doi-tac/'), seed.slug).toBe(true)
    }
    const slugs = [...SEED_DEALS, ...SEED_PARTNER_DEALS].map((s) => s.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('splits the board into Minh Việt and partner blocks, hiding ended partner offers', () => {
    const now = new Date('2026-12-01T00:00:00Z')
    const mk = (deal: (typeof SEED_DEALS)[number]['deal']) => ({ deal, state: dealState(deal, now) })
    const own = mk(SEED_DEALS[0]!.deal)
    const live = mk(SEED_PARTNER_DEALS[0]!.deal)
    const ended = mk({ ...SEED_PARTNER_DEALS[1]!.deal, endsAt: '2026-11-01T00:00:00.000Z' })
    const split = splitBySource([own, live, ended])
    expect(split.own).toEqual([own])
    expect(split.partner).toEqual([live])
  })

  it('default page texts name both blocks and stay valid', () => {
    expect(DEFAULT_DEAL_LANDING.ownTitle).toBe('Ưu đãi tour Minh Việt')
    expect(DEFAULT_DEAL_LANDING.partnerTitle).toBe('Ưu đãi từ đối tác')
    expect(dealLandingSchema.safeParse(DEFAULT_DEAL_LANDING).success).toBe(true)
  })
})
