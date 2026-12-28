'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ArticleCard } from '@/components/content/article-card'
import { categoryPath } from '@/constants/content'
import { cn } from '@/lib/utils'
import type { NewsGroup } from '@/lib/content/content-public'

/**
 * Filter buttons + cards of the Hải Phòng news section. All groups arrive
 * with the page, so filtering makes no request. Only categories that have
 * articles are passed in: a new one appears with its first article.
 */
export function HaiPhongNews({ parent, items, allLabel, moreLabel }: { parent: NewsGroup; items: NewsGroup[]; allLabel: string; moreLabel: string }) {
  const [slug, setSlug] = useState(parent.slug)
  const active = items.find((g) => g.slug === slug) ?? parent

  return (
    <>
      {items.length > 1 && (
        <div role="group" aria-label="Lọc bài theo chuyên mục" className="-mx-4 mt-8 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
          {[parent, ...items].map((g) => (
            <button
              key={g.slug}
              type="button"
              aria-pressed={g.slug === active.slug}
              onClick={() => setSlug(g.slug)}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                g.slug === active.slug
                  ? 'border-mv-journey-blue bg-mv-journey-blue text-white'
                  : 'border-mv-border-soft bg-white text-mv-deep-navy hover:border-mv-journey-blue hover:text-mv-journey-blue',
              )}
            >
              {g === parent ? allLabel : g.name}
            </button>
          ))}
        </div>
      )}
      <ul className={cn('mt-8 grid gap-6', active.items.length === 1 ? 'mx-auto max-w-md' : 'sm:grid-cols-2', active.items.length === 2 && 'mx-auto max-w-4xl', active.items.length >= 3 && 'lg:grid-cols-3')}>
        {active.items.map((article) => (
          <li key={article.key}>
            <ArticleCard article={article} />
          </li>
        ))}
      </ul>
      <div className="mt-8 text-center">
        <Link href={categoryPath(active.slug)} className="inline-flex items-center gap-2 rounded-full border border-mv-journey-blue bg-white px-6 py-3 text-sm font-semibold text-mv-journey-blue hover:bg-mv-journey-blue hover:text-white">
          {moreLabel}: {active.name}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </>
  )
}
