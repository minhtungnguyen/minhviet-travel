/**
 * Pure helpers for paging the Admin Media Library (/admin/media).
 *
 * The page used to fetch only the first 24 files (oldest first) and had no
 * way to reach the rest, so "108 tệp" showed 24 pictures and every new
 * upload landed on a page nobody could open. These helpers build the page
 * numbers, the "Đang xem 1–48 / 108" label and the links that keep the
 * current folder and search term.
 */

export const MEDIA_PAGE_SIZE = 48

export function totalPages(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / pageSize))
}

/** "1–48" style range of the files shown on this page, or null when the page is empty. */
export function shownRange(page: number, pageSize: number, total: number, shownCount: number): { from: number; to: number } | null {
  if (shownCount <= 0 || total <= 0) return null
  const from = (page - 1) * pageSize + 1
  return { from, to: Math.min(total, from + shownCount - 1) }
}

/**
 * Page numbers to draw, with `null` for a gap ("…"). Always shows the first
 * and last page and up to one neighbour each side of the current page.
 */
export function pageList(current: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const keep = new Set([1, pages, current - 1, current, current + 1].filter((p) => p >= 1 && p <= pages))
  const sorted = [...keep].sort((a, b) => a - b)
  const out: (number | null)[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(p - sorted[i - 1] === 2 ? p - 1 : null)
    out.push(p)
  })
  return out
}

/** Link to a page of the Library (or its Thùng rác) that keeps the folder and search term. */
export function mediaPageHref(params: { page?: number; folderId?: string; search?: string; view?: 'trash' }): string {
  const q = new URLSearchParams()
  if (params.view === 'trash') q.set('view', 'trash')
  if (params.folderId) q.set('folderId', params.folderId)
  const term = params.search?.trim()
  if (term) q.set('search', term)
  if (params.page && params.page > 1) q.set('page', String(params.page))
  const s = q.toString()
  return s ? `/admin/media?${s}` : '/admin/media'
}

/** Search term made safe for a PostgREST `or(...ilike...)` filter. */
export function sanitizeMediaSearch(term: string | undefined): string | null {
  const cleaned = (term ?? '').replace(/[%,()*\\]/g, ' ').replace(/\s+/g, ' ').trim()
  return cleaned ? cleaned : null
}
