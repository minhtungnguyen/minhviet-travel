import { describe, expect, it } from 'vitest'
import { SEED_PARTNER_DEALS } from '@/lib/deals/deal-partner-seed'
import { SEED_DEALS } from '@/lib/deals/deal-seed'
import { splitBySource } from '@/lib/deals/deal-source'
import { inferPartnerKind, partnerKind, partnerKindTexts } from '@/lib/deals/partner-kind'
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
    expect(split.supplier).toEqual([])
  })

  it('puts suppliers (hãng bay, khách sạn…) and partners in separate blocks', () => {
    const now = new Date('2026-12-01T00:00:00Z')
    const mk = (p: typeof partner & { kind?: 'nha-cung-cap' | 'doi-tac' }) => {
      const deal = dealSchema.parse({ ...base, partner: p })
      return { deal, state: dealState(deal, now) }
    }
    const airline = mk({ ...partner, name: 'Shenzhen Airlines (ZH)' })
    const voucher = mk({ ...partner, name: 'Dr Green' })
    const chosen = mk({ ...partner, name: 'Dr Green', kind: 'nha-cung-cap' })
    const split = splitBySource([airline, voucher, chosen])
    expect(split.supplier).toEqual([airline, chosen])
    expect(split.partner).toEqual([voucher])
  })

  it('guesses the kind of offers saved before the choice existed', () => {
    for (const name of ['Shenzhen Airlines (ZH)', 'Vietnam Airlines', 'Khách sạn Mường Thanh', 'VinWonders Nha Trang', 'Sun World Bà Nà', 'Bảo hiểm DBV', 'Du thuyền Lan Hạ'])
      expect(inferPartnerKind(name), name).toBe('nha-cung-cap')
    for (const name of ['Dr Green', 'FDI Work', 'Học viện HPM', 'Hair Salon An']) expect(inferPartnerKind(name), name).toBe('doi-tac')
    expect(partnerKind({ name: 'Vietnam Airlines', kind: 'doi-tac' })).toBe('doi-tac')
    expect(dealSchema.safeParse({ ...base, partner: { ...partner, kind: 'khac' } }).success).toBe(false)
  })

  it('every sample partner card is a đối tác voucher', () => {
    for (const seed of SEED_PARTNER_DEALS) expect(seed.deal.partner?.kind, seed.slug).toBe('doi-tac')
  })

  it('default page texts name both blocks and stay valid', () => {
    expect(DEFAULT_DEAL_LANDING.ownTitle).toBe('Ưu đãi tour Minh Việt')
    expect(DEFAULT_DEAL_LANDING.partnerTitle).toBe('Ưu đãi từ đối tác')
    expect(DEFAULT_DEAL_LANDING.supplierTitle).toBe('Ưu đãi từ nhà cung cấp')
    expect(partnerKindTexts({ heroTitle: 'x', heroImages: [] }, 'nha-cung-cap').cardLabel).toBe('Ưu đãi từ nhà cung cấp')
    expect(partnerKindTexts({ heroTitle: 'x', heroImages: [], partnerCardLabel: 'Quà từ đối tác' }, 'doi-tac').cardLabel).toBe('Quà từ đối tác')
    expect(dealLandingSchema.safeParse(DEFAULT_DEAL_LANDING).success).toBe(true)
  })
})
