import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { CONTENT_CATEGORY_PRESETS } from '@/constants/content'
import { siteMenuSchema, siteMenuSeed } from '@/lib/site-menu/site-menu'

const allHrefs = () =>
  siteMenuSeed.main.items.flatMap((item) => [item.href, ...item.columns.flatMap((c) => c.links.map((l) => l.href))]).concat(siteMenuSeed.cta.href)

/** `/tours?type=x#y` → app/tours/page.tsx must exist (no 404 links in the default menu). */
function routeExists(href: string): boolean {
  const p = href.split(/[?#]/)[0] || '/'
  // /tin-tuc/<category>: served by app/tin-tuc/[slug] from the news categories.
  if (p.startsWith('/tin-tuc/')) return CONTENT_CATEGORY_PRESETS.some((c) => `/tin-tuc/${c.slug}` === p)
  const dir = path.join(process.cwd(), 'app', p === '/' ? '' : p)
  return existsSync(path.join(dir, 'page.tsx'))
}

describe('site menu seed', () => {
  it('is valid against its own schema', () => {
    expect(siteMenuSchema.safeParse(siteMenuSeed).success).toBe(true)
  })

  it('only links to pages that exist', () => {
    const broken = allHrefs().filter((h) => h.startsWith('/') && !routeExists(h))
    expect(broken).toEqual([])
  })

  it('lists no link twice inside one drop-down', () => {
    for (const item of siteMenuSeed.main.items) {
      const labels = item.columns.flatMap((c) => c.links.map((l) => l.label.toLowerCase()))
      expect(new Set(labels).size).toBe(labels.length)
    }
  })

  it('keeps MICE and Team Building out of the Tour menu (brief mục 16)', () => {
    const tour = siteMenuSeed.main.items.find((i) => i.label === 'Tour')
    const labels = tour?.columns.flatMap((c) => c.links.map((l) => l.label)) ?? []
    expect(labels.some((l) => /mice|team ?building/i.test(l))).toBe(false)
  })

  it('sends each Tour and MICE entry to its own page, never two to the same one (brief mục 16)', () => {
    for (const label of ['Tour', 'Sự kiện & MICE']) {
      const item = siteMenuSeed.main.items.find((i) => i.label === label)
      const main = item?.columns[0].links.map((l) => l.href.split(/[?#]/)[0]) ?? []
      expect(main.length).toBeGreaterThan(1)
      expect(new Set(main).size).toBe(main.length)
      expect(main.every((href) => !href.includes('?'))).toBe(true)
    }
    const tour = siteMenuSeed.main.items.find((i) => i.label === 'Tour')
    // Same order as the 3 tour types on /tours (work order mục I): ghép quốc tế, ghép trong nước, thiết kế riêng.
    expect(tour?.columns.flatMap((c) => c.links.map((l) => l.label))).toEqual([
      'Tour ghép quốc tế',
      'Tour ghép trong nước',
      'Tour doanh nghiệp',
      'Tour học sinh, sinh viên',
      'Tour gia đình',
      'Tour thiết kế trọn gói',
    ])
  })

  it('shows Tin tức as its own main item, between Ưu đãi and Về chúng tôi, not inside a drop-down', () => {
    const labels = siteMenuSeed.main.items.map((i) => i.label)
    const news = siteMenuSeed.main.items.find((i) => i.label === 'Tin tức')
    expect(news).toMatchObject({ href: '/tin-tuc', columns: [] })
    expect(labels.indexOf('Tin tức')).toBe(labels.indexOf('Ưu đãi') + 1)
    expect(labels.indexOf('Về chúng tôi')).toBe(labels.indexOf('Tin tức') + 1)
    const inDropDowns = siteMenuSeed.main.items.flatMap((i) => i.columns.flatMap((c) => c.links.map((l) => l.href)))
    expect(inDropDowns).not.toContain('/tin-tuc')
  })

  it('rejects an empty label', () => {
    const bad = structuredClone(siteMenuSeed)
    bad.main.items[0].label = '  '
    expect(siteMenuSchema.safeParse(bad).success).toBe(false)
  })
})
