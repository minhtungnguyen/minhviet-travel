import type { Deal } from '@/modules/content/schemas/deal.schema'
import type { DealState } from '@/lib/deals/deal-status'

export const HOMEPAGE_DEAL_LIMIT = 3

/**
 * Offers shown on the homepage: running, real ones only. Minh Việt's own
 * tours come before supplier and partner offers; inside each group the
 * board's order stays (featured first, then soonest deadline).
 *
 * With fewer than `min` running offers the list is empty and the section
 * hides itself; it comes back on its own once there are enough again.
 */
export function pickHomepageDeals<T extends { deal: Deal; state: DealState }>(deals: T[], min: number, limit = HOMEPAGE_DEAL_LIMIT): T[] {
  const running = deals.filter((d) => d.state === 'active' && !d.deal.isSample)
  if (running.length < min) return []
  return [...running.filter((d) => !d.deal.partner), ...running.filter((d) => d.deal.partner)].slice(0, limit)
}
