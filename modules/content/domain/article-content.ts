import type { ArticleBlock } from '@/modules/content/schemas/content.schema'
import type { ContentLifecycleStatus } from '@/modules/content/domain/types'

/**
 * Pure helpers shared by the admin service and the public pages. No
 * Supabase, no `server-only`: unit-testable on their own.
 */

/** "Đà Nẵng: 5 điều cần biết!" → "da-nang-5-dieu-can-biet". */
export function slugify(input: string, maxLength = 120): string {
  const base = foldVietnamese(input)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (base.length <= maxLength) return base
  const cut = base.slice(0, maxLength)
  const lastDash = cut.lastIndexOf('-')
  return (lastDash > 20 ? cut.slice(0, lastDash) : cut).replace(/-+$/g, '')
}

/** Lowercase and strip Vietnamese diacritics (đ → d). Used for slugs and search. */
export function foldVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

/**
 * Segments under /tin-tuc/ that an article slug may never take: every
 * category slug (checked against the DB too, see 0020 trigger) plus the
 * fixed sub-routes the Content Hub owns or may add.
 */
export const RESERVED_ARTICLE_SLUGS = new Set(['tac-gia', 'tim-kiem', 'trang', 'rss', 'rss-xml', 'feed', 'chuyen-muc', 'tag'])

export function blockPlainText(block: ArticleBlock): string {
  switch (block.type) {
    case 'paragraph':
    case 'heading':
    case 'quote':
    case 'callout':
      return block.text
    case 'list':
      return block.items.join(' ')
    case 'image':
      return [block.alt, block.caption].filter(Boolean).join(' ')
    case 'gallery':
      return [...block.images.flatMap((image) => [image.alt, image.caption]), block.caption].filter(Boolean).join(' ')
    case 'faq':
      return block.items.map((item) => `${item.question} ${item.answer}`).join(' ')
    case 'cta':
      return [block.title, block.description].filter(Boolean).join(' ')
    case 'video':
      return block.title ?? ''
    case 'audio':
      return [block.title, block.station].filter(Boolean).join(' ')
    case 'press':
      return [block.outlet, block.title, block.excerpt].filter(Boolean).join(' ')
  }
}

export function articlePlainText(body: ArticleBlock[]): string {
  return body.map(blockPlainText).join(' ').replace(/\s+/g, ' ').trim()
}

/** ~200 words/minute for Vietnamese prose; never below 1. */
export function estimateReadingMinutes(body: ArticleBlock[]): number {
  const words = articlePlainText(body).split(' ').filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

export function buildSearchText(title: string, excerpt: string | null | undefined, body: ArticleBlock[]): string {
  return foldVietnamese([title, excerpt ?? '', articlePlainText(body)].join(' ')).replace(/\s+/g, ' ').trim().slice(0, 20000)
}

export type TocEntry = { id: string; text: string; level: 2 | 3 }

/** Stable, unique anchor ids for every heading block, in body order. */
export function buildTableOfContents(body: ArticleBlock[]): TocEntry[] {
  const seen = new Map<string, number>()
  const entries: TocEntry[] = []
  for (const block of body) {
    if (block.type !== 'heading') continue
    const base = slugify(block.text, 60) || 'muc'
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    entries.push({ id: count === 0 ? base : `${base}-${count + 1}`, text: block.text, level: block.level })
  }
  return entries
}

/** Editorial workflow. Same shape as the CMS page workflow, plus "back to draft". */
export const VALID_ARTICLE_TRANSITIONS: Record<ContentLifecycleStatus, ContentLifecycleStatus[]> = {
  DRAFT: ['IN_REVIEW', 'ARCHIVED'],
  IN_REVIEW: ['APPROVED', 'DRAFT', 'ARCHIVED'],
  APPROVED: ['SCHEDULED', 'PUBLISHED', 'DRAFT', 'ARCHIVED'],
  SCHEDULED: ['PUBLISHED', 'DRAFT', 'ARCHIVED'],
  PUBLISHED: ['ARCHIVED', 'DRAFT'],
  ARCHIVED: ['DRAFT'],
}

export function canTransition(from: ContentLifecycleStatus, to: ContentLifecycleStatus): boolean {
  return VALID_ARTICLE_TRANSITIONS[from]?.includes(to) ?? false
}

/** Permission each target status needs (mirrors the DB guard in policies/0008). */
export function permissionForTransition(to: ContentLifecycleStatus, from: ContentLifecycleStatus): string {
  if (to === 'PUBLISHED' || to === 'SCHEDULED') return 'content.article.publish'
  if (from === 'PUBLISHED' || from === 'SCHEDULED') return 'content.article.publish'
  if (to === 'APPROVED') return 'content.article.review'
  return 'content.article.update'
}
