import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, CalendarDays, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PublicArticleCard } from '@/lib/content/content-public'

export function formatArticleDate(iso: string): string {
  return new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })
}

export function ArticleCard({ article, priority = false, className }: { article: PublicArticleCard; priority?: boolean; className?: string }) {
  return (
    <article
      className={cn(
        'group flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-soft transition-all duration-mv-normal hover:-translate-y-1 hover:shadow-soft-lg',
        className,
      )}
    >
      <Link href={article.href} className="relative block aspect-[16/10] overflow-hidden" tabIndex={-1} aria-hidden>
        <Image
          src={article.image.src}
          alt={article.image.alt}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
          className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105"
        />
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {article.category && (
            <span className="font-semibold uppercase tracking-wide text-mv-journey-blue">{article.category.name}</span>
          )}
          <span className="flex items-center gap-1">
            <CalendarDays className="size-3.5" aria-hidden />
            <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>
          </span>
          {article.readingMinutes && (
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              {article.readingMinutes} phút đọc
            </span>
          )}
        </div>
        <h3 className="mt-2 line-clamp-2 text-pretty font-display text-base font-semibold leading-snug text-foreground">
          <Link href={article.href} className="transition-colors hover:text-mv-journey-blue">
            {article.title}
          </Link>
        </h3>
        {article.excerpt && <p className="mt-2 line-clamp-2 flex-1 text-sm text-muted-foreground">{article.excerpt}</p>}
        <Link
          href={article.href}
          className="link-underline mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-mv-journey-blue"
          aria-label={`Đọc tiếp: ${article.title}`}
        >
          Đọc tiếp <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </article>
  )
}

/** Large lead story at the top of the hub. */
export function FeaturedArticleCard({ article }: { article: PublicArticleCard }) {
  return (
    <article className="group grid overflow-hidden rounded-2xl bg-card shadow-soft lg:grid-cols-[1.35fr_1fr]">
      <Link href={article.href} className="relative block aspect-[16/10] overflow-hidden lg:aspect-auto lg:min-h-[360px]" tabIndex={-1} aria-hidden>
        <Image
          src={article.image.src}
          alt={article.image.alt}
          fill
          priority
          sizes="(min-width: 1024px) 60vw, 100vw"
          className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105"
        />
      </Link>
      <div className="flex flex-col justify-center p-6 lg:p-10">
        {article.category && (
          <span className="text-xs font-semibold uppercase tracking-wide text-mv-journey-blue">{article.category.name}</span>
        )}
        <h2 className="mt-3 text-balance font-display text-2xl font-bold leading-tight text-mv-deep-navy lg:text-3xl">
          <Link href={article.href} className="transition-colors hover:text-mv-journey-blue">
            {article.title}
          </Link>
        </h2>
        {article.excerpt && <p className="mt-3 line-clamp-3 text-muted-foreground">{article.excerpt}</p>}
        <p className="mt-4 flex items-center gap-1.5 text-sm text-muted-foreground">
          <CalendarDays className="size-4 text-mv-journey-blue" aria-hidden />
          <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>
        </p>
        <Link href={article.href} className="link-underline mt-6 inline-flex items-center gap-1.5 font-semibold text-mv-journey-blue">
          Đọc bài viết <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </article>
  )
}
