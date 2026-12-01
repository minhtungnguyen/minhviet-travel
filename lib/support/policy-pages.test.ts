import { describe, expect, it } from 'vitest'
import { POLICY_PAGES, isPolicyLive, parsePolicyBody, policyPageSchema } from '@/lib/support/policy-pages'
import { siteFooterSchema, siteFooterSeed, visibleFooterColumns } from '@/lib/site-footer/site-footer'
import { faqHubContentSchema, faqHubContentSeed } from '@/lib/support/faq-hub-content'
import { contactPageContentSchema, contactPageContentSeed } from '@/lib/contact/contact-page-content'

describe('footer support pages (brief mục 12)', () => {
  it('ships every policy page empty and switched off', () => {
    for (const page of Object.values(POLICY_PAGES)) {
      const content = policyPageSchema.parse(page.seed)
      expect(content.page.published).toBe(false)
      expect(content.page.sections).toEqual([])
      expect(isPolicyLive(content)).toBe(false)
    }
  })

  it('needs both the switch and real sections to go live', () => {
    const seed = POLICY_PAGES['chinh-sach-bao-mat'].seed
    expect(isPolicyLive({ ...seed, page: { ...seed.page, published: true } })).toBe(false)
    const filled = { ...seed, page: { ...seed.page, published: true, sections: [{ heading: 'Phạm vi', body: 'Nội dung' }] } }
    expect(isPolicyLive(filled)).toBe(true)
  })

  it('turns editor text into paragraphs and bullet lists', () => {
    expect(parsePolicyBody('Dòng một\ndòng tiếp\n\n- Ý A\n- Ý B\nKết')).toEqual([
      { kind: 'p', text: 'Dòng một dòng tiếp' },
      { kind: 'ul', items: ['Ý A', 'Ý B'] },
      { kind: 'p', text: 'Kết' },
    ])
  })

  it('hides footer links to switched-off pages and drops empty columns', () => {
    const cols = visibleFooterColumns(siteFooterSeed.columns, new Set(['/dieu-khoan', '/chinh-sach-bao-mat', '/huong-dan-thanh-toan']))
    const support = cols.find((c) => c.heading === 'Hỗ trợ')!
    expect(support.links.map((l) => l.href)).toEqual(['/hoi-dap', '/contact'])
    expect(visibleFooterColumns([{ heading: 'X', links: [{ label: 'a', href: '/dieu-khoan#muc-1' }] }], new Set(['/dieu-khoan']))).toEqual([])
  })

  it('footer has no dead English placeholder links left', () => {
    const hrefs = siteFooterSeed.columns.flatMap((c) => c.links.map((l) => l.href))
    expect(hrefs).not.toContain('/faq')
    expect(hrefs.some((h) => h.startsWith('/policy/'))).toBe(false)
  })

  it('seeds are valid', () => {
    expect(() => siteFooterSchema.parse(siteFooterSeed)).not.toThrow()
    expect(() => faqHubContentSchema.parse(faqHubContentSeed)).not.toThrow()
    expect(() => contactPageContentSchema.parse(contactPageContentSeed)).not.toThrow()
  })
})
