/**
 * Building blocks shared by the long lists in Admin (owner 27/12/2026: one
 * set for tour ghép, nhà cung cấp, khách sạn, du thuyền, combo). A list keeps
 * its search, filters and page in the address, so a filtered list can be sent
 * to a colleague and "Quay lại" lands on the same rows. Pure, client-safe.
 */
export type RawParams = Record<string, string | string[] | undefined>
/** The address of a list as plain text values, defaults left out. */
export type ListQuery = Record<string, string | undefined>

export const PAGE_PARAM = 'trang'
export const ADMIN_LIST_PAGE_SIZE = 25

export const firstParam = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? ''

/** The value when it is one of `allowed`, else undefined. */
export function pickParam<T extends string>(value: string, allowed: readonly T[]): T | undefined {
  return (allowed as readonly string[]).includes(value) ? (value as T) : undefined
}

export function pageParam(value: string | string[] | undefined): number {
  const page = Number.parseInt(firstParam(value), 10)
  return Number.isFinite(page) && page > 1 ? Math.min(page, 10_000) : 1
}

export const isIsoDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value)

/** The same list with some values changed. Any change other than the page itself starts again at page 1. */
export function listHref(basePath: string, query: ListQuery, change: ListQuery = {}): string {
  const next: ListQuery = { ...query, ...change }
  if (!(PAGE_PARAM in change)) delete next[PAGE_PARAM]
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(next)) if (value) params.set(key, value)
  const text = params.toString()
  return text ? `${basePath}?${text}` : basePath
}

/**
 * A list whose rows are all in the browser already gives the kit this: it only
 * changes the address (no trip to the server) and the list redraws from it.
 */
export type ListNavigate = (href: string, replace?: boolean) => void
/** For `<Link onNavigate>`; opening in a new tab still works. */
export const navigateWith = (navigate: ListNavigate, href: string) => (event: { preventDefault: () => void }) => {
  event.preventDefault()
  navigate(href)
}

/** Lower-case, no Vietnamese accents, single spaces: "Đài  Loan" → "dai loan". */
export function foldText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** "Hồng Kông" → "hong-kong", for a value in the address. */
export const slugText = (text: string) => foldText(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Every word of the search must be somewhere in the texts, accents ignored. */
export function matchesWords(texts: (string | undefined | null)[], search: string): boolean {
  const words = foldText(search).split(' ').filter(Boolean)
  if (words.length === 0) return true
  const hay = foldText(texts.filter(Boolean).join(' '))
  return words.every((word) => hay.includes(word))
}

export const pageCount = (total: number, pageSize = ADMIN_LIST_PAGE_SIZE) => Math.max(1, Math.ceil(total / pageSize))

/** One page of rows; a page past the end (after a filter or a delete) becomes the last one. */
export function pageOf<T>(rows: T[], wanted: number, pageSize = ADMIN_LIST_PAGE_SIZE) {
  const pages = pageCount(rows.length, pageSize)
  const page = Math.min(Math.max(1, wanted), pages)
  return { rows: rows.slice((page - 1) * pageSize, page * pageSize), page, pages, total: rows.length }
}

/** "1–25 trên 86". */
export function rangeLabel(page: number, total: number, pageSize = ADMIN_LIST_PAGE_SIZE): string {
  if (total === 0) return '0'
  return `${(page - 1) * pageSize + 1}–${Math.min(total, page * pageSize)} trên ${total.toLocaleString('vi-VN')}`
}

/** Page numbers to show: first, last, current ±1, with gaps as null. */
export function pageWindow(page: number, pages: number): (number | null)[] {
  const wanted = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)
  return wanted.flatMap((n, i) => (i > 0 && n - wanted[i - 1] > 1 ? [null, n] : [n]))
}
