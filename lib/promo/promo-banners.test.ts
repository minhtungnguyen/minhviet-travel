import { describe, expect, it } from 'vitest'
import {
  bannerHref,
  bannerRel,
  bannerStatus,
  clickRate,
  isSitewideExcluded,
  matchesPath,
  pathMatches,
  promoBannerInputSchema,
  selectBanners,
  type PromoBanner,
} from '@/lib/promo/promo-banners'

const base: PromoBanner = {
  id: '1',
  placement: 'HOME_TOP',
  imageDesktop: '/a.jpg',
  imageMobile: null,
  alt: 'Banner',
  linkUrl: '/uu-dai',
  openInNewTab: false,
  isSponsored: false,
  sponsorName: null,
  badgeLabel: null,
  utmSource: 'minhviettravel',
  utmMedium: 'banner',
  utmCampaign: 'he-2027',
  targetPaths: [],
  startsAt: null,
  endsAt: null,
  position: 0,
}

describe('promo banners', () => {
  it('matches page prefixes, homepage only exactly', () => {
    expect(pathMatches('/', '/')).toBe(true)
    expect(pathMatches('/', '/visa')).toBe(false)
    expect(pathMatches('/visa', '/visa/han-quoc')).toBe(true)
    expect(pathMatches('/visa', '/visa-extra')).toBe(false)
    expect(matchesPath({ targetPaths: [] }, '/anything')).toBe(true)
    expect(matchesPath({ targetPaths: ['/cruises'] }, '/hotels')).toBe(false)
  })

  it('keeps checkout and account pages free of site-wide banners', () => {
    expect(isSitewideExcluded('/ve-may-bay/thanh-toan/abc')).toBe(true)
    expect(isSitewideExcluded('/admin/banner')).toBe(true)
    expect(isSitewideExcluded('/ve-may-bay')).toBe(false)
  })

  it('adds UTM only to external links and keeps existing params', () => {
    expect(bannerHref(base)).toBe('/uu-dai')
    expect(bannerHref({ ...base, linkUrl: 'https://dulichhaiphong.vn/le-hoi?x=1' })).toBe(
      'https://dulichhaiphong.vn/le-hoi?x=1&utm_source=minhviettravel&utm_medium=banner&utm_campaign=he-2027',
    )
    expect(bannerHref({ ...base, linkUrl: 'https://a.vn/?utm_source=keep' })).toContain('utm_source=keep')
  })

  it('marks sponsored links', () => {
    expect(bannerRel(base)).toBeUndefined()
    expect(bannerRel({ ...base, isSponsored: true, linkUrl: 'https://a.vn' })).toBe('sponsored noopener')
  })

  it('selects running banners of a placement in order', () => {
    const now = new Date('2027-06-01T00:00:00Z')
    const list: PromoBanner[] = [
      { ...base, id: 'b', position: 2 },
      { ...base, id: 'a', position: 1 },
      { ...base, id: 'later', startsAt: '2027-07-01T00:00:00Z' },
      { ...base, id: 'ended', endsAt: '2027-05-01T00:00:00Z' },
      { ...base, id: 'other', placement: 'POPUP' },
    ]
    expect(selectBanners(list, 'HOME_TOP', '/', now).map((b) => b.id)).toEqual(['a', 'b'])
  })

  it('validates admin input', () => {
    const ok = promoBannerInputSchema.safeParse({
      placement: 'SERVICE_TOP',
      name: 'Hè',
      imageDesktop: 'https://x.supabase.co/a.jpg',
      alt: 'Combo Cát Bà hè',
      linkUrl: '/combo',
      startsAt: '2027-06-01T00:00:00.000Z',
      endsAt: '2027-05-01T00:00:00.000Z',
    })
    expect(ok.success).toBe(false)
    expect(ok.error?.issues[0]?.path).toEqual(['endsAt'])
    const bad = promoBannerInputSchema.safeParse({ placement: 'HOME_TOP', name: 'x', imageDesktop: 'a.jpg', alt: 'abc', linkUrl: 'javascript:alert(1)' })
    expect(bad.success).toBe(false)
  })

  it('labels status and click rate', () => {
    const now = new Date('2027-06-01T00:00:00Z')
    expect(bannerStatus({ isActive: false, startsAt: null, endsAt: null }, now).key).toBe('off')
    expect(bannerStatus({ isActive: true, startsAt: '2027-07-01T00:00:00Z', endsAt: null }, now).key).toBe('scheduled')
    expect(clickRate(0, 0)).toBe('–')
    expect(clickRate(200, 3)).toBe('1,5%')
  })
})

describe('FAQ side placements', () => {
  it('are listed with tall-banner info so the admin form shows them', async () => {
    const { PROMO_PLACEMENTS, PLACEMENT_INFO } = await import('@/lib/promo/promo-banners')
    for (const p of ['FAQ_SIDE_LEFT', 'FAQ_SIDE_RIGHT'] as const) {
      expect(PROMO_PLACEMENTS).toContain(p)
      expect(PLACEMENT_INFO[p].vertical).toBe(true)
      expect(PLACEMENT_INFO[p].pageTargeting).toBe(true)
    }
  })
})
