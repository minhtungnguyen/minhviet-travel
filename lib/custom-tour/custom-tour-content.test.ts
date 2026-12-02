import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import {
  customTourContentSchema,
  customTourContentSeed as seed,
  parseInlineLinks,
  stripInlineLinks,
} from '@/lib/custom-tour/custom-tour-content'
import { CMS_PAGES } from '@/lib/cms/page-registry'

const pageExists = (href: string) => {
  const path = href.split(/[?#]/)[0]
  return existsSync(join(process.cwd(), 'app', path === '/' ? '' : path, 'page.tsx'))
}

describe('Tour thiết kế trọn gói CMS content (brief mục 16, đợt 2)', () => {
  it('seed is valid and registered for Admin', () => {
    expect(() => customTourContentSchema.parse(seed)).not.toThrow()
    expect(CMS_PAGES['tour-thiet-ke'].path).toBe('/tour-thiet-ke')
  })

  it('only uses image files that exist', () => {
    const images = [
      seed.seo.ogImage,
      seed.hero.image.src,
      ...seed.programTypes.items.map((i) => i.image.src),
      ...seed.inspiration.items.map((i) => i.image.src),
      ...seed.gallery.items.map((i) => i.image.src),
    ]
    for (const src of images) expect(existsSync(join(process.cwd(), 'public', src)), src).toBe(true)
  })

  it('links only to pages that exist or to anchors', () => {
    const faqLinks = seed.faq.items.flatMap((f) => parseInlineLinks(f.answer)).flatMap((p) => ('href' in p ? [p.href] : []))
    const hrefs = [
      seed.hero.primaryCta.href,
      seed.hero.secondaryCta.href,
      ...seed.programTypes.items.map((i) => i.cta.href),
      ...seed.inspiration.items.map((i) => i.cta.href),
      seed.gallery.cta.href,
      seed.finalCta.primaryCta.href,
      ...faqLinks,
    ]
    expect(faqLinks).toEqual(['/mice', '/tour-ghep-quoc-te', '/tour-ghep-trong-nuoc'])
    for (const href of hrefs) if (!href.startsWith('#')) expect(pageExists(href), href).toBe(true)
  })

  it('publishes no prices and no "N năm" claims', () => {
    const all = JSON.stringify(seed)
    expect(all).not.toMatch(/\d{1,3}([.,]\d{3})+\s*(đ|₫|vnđ|đồng)|\d+([.,]\d+)?\s*triệu/i)
    expect(all).not.toMatch(/\d+\+?\s*năm (kinh nghiệm|hoạt động)/i)
  })
})

describe('parseInlineLinks', () => {
  it('splits text and links', () => {
    expect(parseInlineLinks('xem [trang MICE](/mice) nhé')).toEqual([
      { text: 'xem ' },
      { label: 'trang MICE', href: '/mice' },
      { text: ' nhé' },
    ])
  })
  it('leaves unsafe links as plain text', () => {
    expect(parseInlineLinks('[x](javascript:alert(1))')).toEqual([{ text: '[x](javascript:alert(1))' }])
  })
  it('strips link markup for plain text', () => {
    expect(stripInlineLinks('a [b](/c) d')).toBe('a b d')
  })
})
