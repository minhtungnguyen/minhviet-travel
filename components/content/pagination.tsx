import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

function pageHref(basePath: string, page: number, search?: string) {
  const params = new URLSearchParams()
  if (search) params.set('q', search)
  if (page > 1) params.set('trang', String(page))
  const query = params.toString()
  return query ? `${basePath}?${query}` : basePath
}

export function ArticlePagination({ basePath, page, pageCount, search }: { basePath: string; page: number; pageCount: number; search?: string }) {
  if (pageCount <= 1) return null
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1)
  const linkClass = 'inline-flex size-10 items-center justify-center rounded-full border text-sm font-medium transition-colors'
  return (
    <nav aria-label="Phân trang" className="mt-12 flex items-center justify-center gap-2">
      {page > 1 && (
        <Link href={pageHref(basePath, page - 1, search)} rel="prev" className={cn(linkClass, 'border-mv-border-soft hover:border-mv-journey-blue')} aria-label="Trang trước">
          <ChevronLeft className="size-4" />
        </Link>
      )}
      {pages.map((p, index) => (
        <span key={p} className="flex items-center gap-2">
          {index > 0 && p - pages[index - 1] > 1 && <span className="text-muted-foreground">…</span>}
          <Link
            href={pageHref(basePath, p, search)}
            aria-current={p === page ? 'page' : undefined}
            className={cn(linkClass, p === page ? 'border-mv-journey-blue bg-mv-journey-blue text-white' : 'border-mv-border-soft hover:border-mv-journey-blue')}
          >
            {p}
          </Link>
        </span>
      ))}
      {page < pageCount && (
        <Link href={pageHref(basePath, page + 1, search)} rel="next" className={cn(linkClass, 'border-mv-border-soft hover:border-mv-journey-blue')} aria-label="Trang sau">
          <ChevronRight className="size-4" />
        </Link>
      )}
    </nav>
  )
}
