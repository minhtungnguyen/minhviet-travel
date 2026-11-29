import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { siteMenuSchema, siteMenuSeed } from '@/lib/site-menu/site-menu'

const allHrefs = () =>
  siteMenuSeed.main.items.flatMap((item) => [item.href, ...item.columns.flatMap((c) => c.links.map((l) => l.href))]).concat(siteMenuSeed.cta.href)

/** `/tours?type=x#y` → app/tours/page.tsx must exist (no 404 links in the default menu). */
function routeExists(href: string): boolean {
  const p = href.split(/[?#]/)[0] || '/'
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

  it('rejects an empty label', () => {
    const bad = structuredClone(siteMenuSeed)
    bad.main.items[0].label = '  '
    expect(siteMenuSchema.safeParse(bad).success).toBe(false)
  })
})
