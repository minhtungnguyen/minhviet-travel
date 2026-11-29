import Link from 'next/link'
import { cn } from '@/lib/utils'
import { CONTENT_BASE_PATH, categoryPath } from '@/constants/content'
import type { PublicCategory } from '@/lib/content/content-public'

/** Horizontal, scrollable on mobile. `activeSlug` undefined = "Tất cả". */
export function CategoryNav({ categories, activeSlug }: { categories: PublicCategory[]; activeSlug?: string }) {
  const items = [{ slug: undefined, name: 'Tất cả', href: CONTENT_BASE_PATH }, ...categories.map((c) => ({ slug: c.slug, name: c.name, href: categoryPath(c.slug) }))]
  return (
    <nav aria-label="Chuyên mục tin tức" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {items.map((item) => {
          const active = item.slug === activeSlug
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'border-mv-journey-blue bg-mv-journey-blue text-white'
                    : 'border-mv-border-soft bg-background text-mv-deep-navy hover:border-mv-journey-blue hover:text-mv-journey-blue',
                )}
              >
                {item.name}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
