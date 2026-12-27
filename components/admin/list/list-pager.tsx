import Link from 'next/link'
import { PAGE_PARAM, listHref, navigateWith, pageWindow, rangeLabel, type ListNavigate, type ListQuery } from '@/lib/admin-list/core'
import { cn } from '@/lib/utils'

export function ListPager({ basePath, query, page, pages, total, pageSize, noun, navigate }: { basePath: string; query: ListQuery; page: number; pages: number; total: number; pageSize?: number; noun: string; navigate?: ListNavigate }) {
  if (total === 0) return null
  const link = (n: number, label: string, disabled = false) => {
    const base = 'inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2.5 text-sm'
    if (disabled) return <span className={cn(base, 'border-border opacity-40')}>{label}</span>
    const current = label === String(page)
    const href = listHref(basePath, query, { [PAGE_PARAM]: n > 1 ? String(n) : undefined })
    return (
      <Link
        href={href}
        onNavigate={navigate && navigateWith(navigate, href)}
        aria-current={current ? 'page' : undefined}
        className={cn(base, current ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary')}
      >
        {label}
      </Link>
    )
  }
  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>
        {rangeLabel(page, total, pageSize)} {noun}
      </span>
      {pages > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {link(page - 1, 'Trước', page <= 1)}
          {pageWindow(page, pages).map((n, i) => (n === null ? <span key={`gap-${i}`}>…</span> : <span key={n}>{link(n, String(n))}</span>))}
          {link(page + 1, 'Sau', page >= pages)}
        </div>
      )}
    </nav>
  )
}
