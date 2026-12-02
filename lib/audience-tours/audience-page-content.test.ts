import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { audiencePageSchema } from '@/lib/audience-tours/audience-page-content'
import { AUDIENCE_CMS_PAGES, AUDIENCE_PAGE_KEYS } from '@/lib/audience-tours/cms-pages'
import { CMS_PAGES } from '@/lib/cms/page-registry'

describe('audience pages (brief mục 16)', () => {
  for (const key of AUDIENCE_PAGE_KEYS) {
    const def = AUDIENCE_CMS_PAGES[key]
    const seed = def.seed
    const allText = JSON.stringify(seed)

    describe(def.label, () => {
      it('is valid against its schema and registered for Admin', () => {
        expect(() => audiencePageSchema.parse(seed)).not.toThrow()
        expect(CMS_PAGES[key].path).toBe(`/${key}`)
      })

      it('has its own route file', () => {
        expect(existsSync(join(process.cwd(), 'app', key, 'page.tsx'))).toBe(true)
      })

      it('only uses image files that exist', () => {
        const images = [
          ...seed.hero.images,
          ...seed.programs.items.map((p) => p.image),
          ...seed.gallery.images,
          ...seed.related.items.map((r) => r.image),
        ]
        for (const image of images) expect(existsSync(join(process.cwd(), 'public', image.src)), image.src).toBe(true)
      })

      it('links only to pages that exist or to anchors on the page', () => {
        const hrefs = [seed.hero.primaryCta.href, seed.hero.secondaryCta.href, ...seed.programs.items.map((p) => p.cta.href), ...seed.related.items.map((r) => r.link.href)]
        for (const href of hrefs) {
          if (href.startsWith('#')) continue
          const path = href.split(/[?#]/)[0]
          expect(existsSync(join(process.cwd(), 'app', path, 'page.tsx')), href).toBe(true)
        }
      })

      it('publishes no prices and no "N năm" claims', () => {
        expect(allText).not.toMatch(/\d{1,3}([.,]\d{3})+\s*(đ|₫|vnđ|đồng)|\d+([.,]\d+)?\s*triệu/i)
        expect(allText).not.toMatch(/\d+\+?\s*năm (kinh nghiệm|hoạt động)/i)
      })

      it('marks sample programs as samples until Minh Việt confirms them', () => {
        expect(seed.notice.show).toBe(true)
        expect(seed.notice.text).toMatch(/mẫu/)
      })

      it('does not link to itself in the related block', () => {
        expect(seed.related.items.map((r) => r.link.href)).not.toContain(def.path)
      })
    })
  }
})
