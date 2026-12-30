/** True when `href` only moves to an anchor (#...) inside the page at `current`. */
export function isSamePageAnchor(href: string, current: string): boolean {
  try {
    const to = new URL(href, current)
    const from = new URL(current)
    return to.hash.length > 1 && to.origin === from.origin && to.pathname === from.pathname && to.search === from.search
  } catch {
    return false
  }
}
