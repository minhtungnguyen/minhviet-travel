import { describe, expect, it } from 'vitest'
import { aboutPageContentSchema, aboutPageContentSeed, isTeamLive } from '@/lib/about/about-page-content'
import { capabilityProfileContentSeed } from '@/lib/capability-profile/capability-profile-content'
import { careersPageContentSchema, careersPageContentSeed, isCareersLive } from '@/lib/careers/careers-page-content'
import { siteFooterSeed, visibleFooterColumns } from '@/lib/site-footer/site-footer'
import { homepageContentSeed } from '@/lib/cms/content/homepage.seed'
import { CMS_PAGES } from '@/lib/cms/page-registry'

describe('cụm Về chúng tôi (brief mục 17)', () => {
  it('seeds are valid and registered in Admin → Nội dung trang', () => {
    expect(aboutPageContentSchema.parse(aboutPageContentSeed)).toBeTruthy()
    expect(careersPageContentSchema.parse(careersPageContentSeed)).toBeTruthy()
    expect(CMS_PAGES['tuyen-dung'].path).toBe('/tuyen-dung')
  })

  it('no boastful "hàng đầu" on Giới thiệu, Hồ sơ năng lực or Tuyển dụng', () => {
    for (const seed of [aboutPageContentSeed, capabilityProfileContentSeed, careersPageContentSeed]) {
      expect(JSON.stringify(seed).toLowerCase()).not.toContain('hàng đầu')
    }
  })

  it('no "N năm" brand age anywhere in the cluster', () => {
    for (const seed of [aboutPageContentSeed, careersPageContentSeed]) {
      expect(JSON.stringify(seed)).not.toMatch(/\d+\+?\s*năm/)
    }
  })

  it('Tuyển dụng states no commission rate, income figure or head count', () => {
    const text = JSON.stringify(careersPageContentSeed)
    expect(text).not.toMatch(/\d\s*%/)
    expect(text).not.toMatch(/\d[\d.,]*\s*(đ|đồng|vnđ|triệu|nghìn|k)\b/i)
    expect(text).not.toMatch(/tuyển\s+\d+/i)
    expect(isCareersLive(careersPageContentSeed)).toBe(true)
    expect(isCareersLive({ ...careersPageContentSeed, page: { ...careersPageContentSeed.page, published: false } })).toBe(false)
    expect(isCareersLive({ ...careersPageContentSeed, posts: [] })).toBe(false)
  })

  it('Đội ngũ ships switched off and needs both the switch and members', () => {
    expect(isTeamLive(aboutPageContentSeed)).toBe(false)
    const on = { team: { ...aboutPageContentSeed.team, show: true } }
    expect(isTeamLive(on)).toBe(false)
    expect(isTeamLive({ team: { ...on.team, members: [{ name: 'A', role: 'B' }] } })).toBe(true)
  })

  it('footer "Về chúng tôi" links point at real pages and anchors', () => {
    const about = siteFooterSeed.columns.find((c) => c.heading === 'Về chúng tôi')!
    expect(about.links.map((l) => l.href)).toEqual(['/about', '/ho-so-nang-luc', '/about#vision', '/about#doi-ngu', '/tin-tuc', '/tuyen-dung'])
  })

  it('hiding the Đội ngũ anchor keeps Giới thiệu and Tầm nhìn', () => {
    const cols = visibleFooterColumns(siteFooterSeed.columns, new Set(['/about#doi-ngu', '/tuyen-dung']))
    const about = cols.find((c) => c.heading === 'Về chúng tôi')!
    expect(about.links.map((l) => l.href)).toEqual(['/about', '/ho-so-nang-luc', '/about#vision', '/tin-tuc'])
  })

  it('the approved CEO message with the red-outfit portrait is the one /about shows', () => {
    const leader = homepageContentSeed.brandCenter.leaderMessage
    expect(leader.approved).toBe(true)
    expect(leader.image?.src).toBe('/images/thuc-te/giam-doc-thuy-anh-chan-dung.webp')
  })
})
