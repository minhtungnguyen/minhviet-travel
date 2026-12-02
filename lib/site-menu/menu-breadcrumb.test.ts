import { describe, expect, it } from 'vitest'
import { siteMenuSeed } from '@/lib/site-menu/site-menu'
import { menuParentOf } from '@/lib/site-menu/menu-breadcrumb'

describe('menuParentOf', () => {
  it('finds the main menu item a page sits under', () => {
    expect(menuParentOf(siteMenuSeed, '/tour-doanh-nghiep')).toEqual({ label: 'Tour', href: '/tours' })
    expect(menuParentOf(siteMenuSeed, '/tour-ghep-quoc-te')).toEqual({ label: 'Tour', href: '/tours' })
    expect(menuParentOf(siteMenuSeed, '/team-building')).toEqual({ label: 'Sự kiện & MICE', href: '/mice' })
  })

  it('skips the item whose own target is the page', () => {
    expect(menuParentOf(siteMenuSeed, '/mice')).toBeNull()
  })

  it('returns null for pages not in the menu', () => {
    expect(menuParentOf(siteMenuSeed, '/khong-co')).toBeNull()
  })
})
