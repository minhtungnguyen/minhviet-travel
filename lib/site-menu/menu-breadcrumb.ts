import type { SiteMenu } from '@/lib/site-menu/site-menu'

export type Crumb = { label: string; href: string }

const pathOf = (href: string) => href.split(/[?#]/)[0] || '/'

/**
 * The middle breadcrumb level for a page, read from the header menu: the
 * main item (e.g. "Tour", "Sự kiện & MICE") whose drop-down links to this
 * path. So renaming a menu item in Admin renames the breadcrumb too.
 * Returns null when the page is not in any drop-down, or is the item's own
 * target (no point in "Trang chủ / Tour / Tour").
 */
export function menuParentOf(menu: SiteMenu, path: string): Crumb | null {
  const target = pathOf(path)
  for (const item of menu.main.items) {
    if (pathOf(item.href) === target) continue
    if (item.columns.some((column) => column.links.some((link) => pathOf(link.href) === target))) {
      return { label: item.label, href: item.href }
    }
  }
  return null
}
