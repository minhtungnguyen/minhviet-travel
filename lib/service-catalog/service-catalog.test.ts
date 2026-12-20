import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { homepageContentSeed as homepageSeed } from '@/lib/cms/content/homepage.seed'
import { homepageContentSchema } from '@/lib/cms/schema'
import { siteMenuSeed } from '@/lib/site-menu/site-menu'
import { siteFooterSchema, siteFooterSeed } from '@/lib/site-footer/site-footer'

/**
 * Brief mục 13: one service catalog, same names and links everywhere
 * (homepage grid, "Dịch vụ du lịch" menu, footer "Dịch vụ" column).
 */
const groups = homepageSeed.coreServices.groups
const bespoke = groups.find((g) => g.id === 'bespoke')!.services
const travel = groups.find((g) => g.id === 'ready-made')!.services
const key = (s: { title?: string; label?: string; href: string }) => `${s.title ?? s.label} → ${s.href}`

function routeExists(href: string): boolean {
  const p = href.split(/[?#]/)[0] || '/'
  return existsSync(path.join(process.cwd(), 'app', p === '/' ? '' : p, 'page.tsx'))
}

describe('service catalog (brief mục 13)', () => {
  it('homepage and footer seeds are valid', () => {
    expect(homepageContentSchema.shape.coreServices.safeParse(homepageSeed.coreServices).success).toBe(true)
    expect(siteFooterSchema.safeParse(siteFooterSeed).success).toBe(true)
  })

  it('lists the 9 travel services of the brief, in order', () => {
    expect(travel.map((s) => s.title)).toEqual([
      'Vé máy bay',
      'Du thuyền cao cấp',
      'Tour du lịch trong và ngoài nước',
      'Khách sạn & resort',
      'Vé vui chơi giải trí',
      'Combo nghỉ dưỡng',
      'Visa',
      'Bảo hiểm du lịch',
      'Thuê xe',
    ])
    expect(bespoke.map((s) => s.title)).toEqual(['Tour đoàn', 'Sự kiện & MICE'])
  })

  it('menu "Dịch vụ du lịch" shows the homepage travel services except Tour (own top menu)', () => {
    const menu = siteMenuSeed.main.items.find((i) => i.label === 'Dịch vụ du lịch')!
    // Work order mục I: /tours is the top "Tour" item; listing it again here duplicated "Xem tất cả tour".
    expect(menu.columns.flatMap((c) => c.links).map(key)).toEqual(travel.filter((s) => s.href !== '/tours').map(key))
    expect(siteMenuSeed.main.items.find((i) => i.label === 'Tour')!.href).toBe('/tours')
  })

  it('footer "Dịch vụ" shows every homepage service', () => {
    const col = siteFooterSeed.columns.find((c) => c.heading === 'Dịch vụ')!
    expect(col.links.map(key)).toEqual([...bespoke, ...travel].map(key))
  })

  it('every service opens a real page and has a colour', () => {
    for (const s of [...bespoke, ...travel]) {
      expect(routeExists(s.href), s.href).toBe(true)
      expect(s.color, s.id).toBeDefined()
    }
  })

  it('ids are unique (they are form option values)', () => {
    const ids = [...bespoke, ...travel].map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
