import { describe, expect, it } from 'vitest'
import { POLICY_PAGES, isPolicyLive, parsePolicyBody, policyPageSchema } from '@/lib/support/policy-pages'
import { siteFooterSchema, siteFooterSeed, stackFooterColumns, visibleFooterColumns } from '@/lib/site-footer/site-footer'
import { faqHubContentSchema, faqHubContentSeed } from '@/lib/support/faq-hub-content'
import { contactPageContentSchema, contactPageContentSeed } from '@/lib/contact/contact-page-content'

describe('footer support pages (brief mục 12)', () => {
  it('ships the 7 e-commerce policies live and Điều khoản still switched off', () => {
    for (const [key, page] of Object.entries(POLICY_PAGES)) {
      const content = policyPageSchema.parse(page.seed)
      if (key === 'dieu-khoan') {
        expect(content.page.sections).toEqual([])
        expect(isPolicyLive(content)).toBe(false)
      } else {
        expect(content.page.sections.length).toBeGreaterThan(0)
        expect(isPolicyLive(content)).toBe(true)
      }
    }
    expect(Object.keys(POLICY_PAGES)).toHaveLength(8)
  })

  it('policy text never promises a 24/7 hotline or shows the old second hotline', () => {
    const text = JSON.stringify(Object.values(POLICY_PAGES).map((p) => p.seed))
    expect(text).not.toMatch(/0973\s?421\s?858/)
    expect(text).not.toMatch(/(hotline|liên hệ)\s*24\/7/i)
  })

  it('needs both the switch and real sections to go live', () => {
    const seed = { ...POLICY_PAGES['dieu-khoan'].seed }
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
    const cols = visibleFooterColumns(siteFooterSeed.columns, new Set(['/dieu-khoan', '/chinh-sach-gia']))
    const support = cols.find((c) => c.heading === 'Hỗ trợ')!
    expect(support.links.map((l) => l.href)).toEqual(['/hoi-dap', '/contact'])
    const policy = cols.find((c) => c.heading === 'Chính sách')!
    expect(policy.links).toHaveLength(6)
    expect(policy.links.map((l) => l.href)).not.toContain('/chinh-sach-gia')
    expect(visibleFooterColumns([{ heading: 'X', links: [{ label: 'a', href: '/dieu-khoan#muc-1' }] }], new Set(['/dieu-khoan']))).toEqual([])
  })

  it('stacks Hỗ trợ under Về chúng tôi so the row keeps 3 link columns', () => {
    const stacks = stackFooterColumns(siteFooterSchema.parse(siteFooterSeed).columns)
    expect(stacks.map((s) => s.map((c) => c.heading))).toEqual([['Về chúng tôi', 'Hỗ trợ'], ['Dịch vụ'], ['Chính sách']])
    expect(stackFooterColumns([{ heading: 'A', stackUnderPrevious: true }])).toEqual([[{ heading: 'A', stackUnderPrevious: true }]])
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
