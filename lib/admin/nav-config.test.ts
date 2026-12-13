import { describe, expect, it } from 'vitest'
import { ADMIN_NAV, ADMIN_NAV_GROUP_ORDER, ROADMAP_PERMISSION, activeNavHref, visibleNavItems } from '@/lib/admin/nav-config'

const all = new Set(ADMIN_NAV.flatMap((i) => (i.permission === null ? [] : Array.isArray(i.permission) ? i.permission : [i.permission])))

describe('admin nav', () => {
  it('every group in use is in the order list and hrefs are unique', () => {
    for (const item of ADMIN_NAV) expect(ADMIN_NAV_GROUP_ORDER).toContain(item.group)
    expect(new Set(ADMIN_NAV.map((i) => i.href)).size).toBe(ADMIN_NAV.length)
  })

  it('keeps each group contiguous so a heading never repeats', () => {
    const groups = visibleNavItems(new Set([...all, ROADMAP_PERMISSION])).map((i) => i.group)
    const seen = new Set<string>()
    groups.forEach((g, i) => {
      if (i > 0 && g !== groups[i - 1]) {
        expect(seen.has(g)).toBe(false)
      }
      seen.add(g)
    })
  })

  it('hides "Sắp có" items from everyone but the roadmap holder', () => {
    const withoutRoadmap = new Set([...all].filter((p) => p !== ROADMAP_PERMISSION))
    expect(visibleNavItems(withoutRoadmap).some((i) => i.comingSoon)).toBe(false)
    expect(visibleNavItems(new Set([ROADMAP_PERMISSION])).some((i) => i.comingSoon)).toBe(true)
  })

  it('a staff member with no permission sees only the dashboard', () => {
    expect(visibleNavItems(new Set()).map((i) => i.href)).toEqual(['/admin'])
  })

  it('puts AI Import under AI Hub and shows it to ai_import.run holders', () => {
    const items = visibleNavItems(new Set(['ai_import.run']))
    expect(items.find((i) => i.href === '/admin/nhap-ai')?.group).toBe('aiHub')
    expect(items.some((i) => i.href === '/admin/ai-hub')).toBe(true)
  })

  it('highlights only the most specific entry', () => {
    const items = visibleNavItems(new Set([...all]))
    expect(activeNavHref('/admin/cms/faqs', items)).toBe('/admin/cms/faqs')
    expect(activeNavHref('/admin/cms/abc', items)).toBe('/admin/cms')
    expect(activeNavHref('/admin/nhap-ai/123', items)).toBe('/admin/nhap-ai')
    expect(activeNavHref('/admin', items)).toBe('/admin')
    expect(activeNavHref('/admin/cmsx', items)).toBe(null)
  })
})
