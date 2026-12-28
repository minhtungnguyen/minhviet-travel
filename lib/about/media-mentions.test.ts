import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { companyProfileUrls, mediaMentionsSchema, mediaMentionsSeed, resolveMentionLink, visibleMentions } from '@/lib/about/media-mentions'
import { aboutPageContentSchema, aboutPageContentSeed } from '@/lib/about/about-page-content'
import { buildTravelAgencySchema } from '@/lib/seo/organization-schema'
import { SITE_INFO_FALLBACK } from '@/lib/site-info/site-info'

const seed = mediaMentionsSeed
const withLink = (link: string) => mediaMentionsSchema.safeParse({ ...seed, mentions: [{ ...seed.mentions[0], link }] }).success

describe('Xuất hiện trên (/about)', () => {
  it('ships valid content whose photos exist', () => {
    expect(aboutPageContentSchema.parse(aboutPageContentSeed).mediaMentions).toEqual(seed)
    for (const m of seed.mentions) if (m.image) expect(existsSync(join(process.cwd(), 'public', m.image.src))).toBe(true)
  })

  it('never presents the directory listing as a certificate', () => {
    expect(JSON.stringify(seed)).not.toMatch(/chứng nhận|chứng thực|bảo chứng|hàng đầu/i)
  })

  it('hides when switched off or empty', () => {
    expect(visibleMentions(seed)).toHaveLength(5)
    expect(visibleMentions({ ...seed, show: false })).toEqual([])
    expect(visibleMentions({ ...seed, mentions: [] })).toEqual([])
  })

  it('accepts own paths and web links only', () => {
    expect(withLink('/tin-tuc/a')).toBe(true)
    expect(withLink('https://bao.vn/a')).toBe(true)
    for (const bad of ['//evil.vn', 'javascript:alert(1)', 'bao.vn/a', '']) expect(withLink(bad)).toBe(false)
  })

  it('opens our own full links in the same tab, others in a new one', () => {
    expect(resolveMentionLink('https://www.minhviettravel.com/tin-tuc/a?x=1')).toEqual({ href: '/tin-tuc/a?x=1', external: false })
    expect(resolveMentionLink('https://minhviettravel.com/about')).toEqual({ href: '/about', external: false })
    expect(resolveMentionLink('https://bao.vn/a').external).toBe(true)
  })

  it('declares only visible association and directory profiles as sameAs', () => {
    const urls = companyProfileUrls(seed)
    expect(urls).toEqual(['https://hpta.vn/danh-ba/HV-0226', seed.mentions[4].link])
    expect(companyProfileUrls({ ...seed, show: false })).toEqual([])
    const { sameAs } = buildTravelAgencySchema(SITE_INFO_FALLBACK, [...urls, ...urls])
    expect(sameAs.filter((u) => u === urls[0])).toHaveLength(1)
  })
})
