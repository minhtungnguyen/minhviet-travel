import type { Deal } from '@/modules/content/schemas/deal.schema'
import type { DealState } from '@/lib/deals/deal-status'

type Item = { deal: Deal; state: DealState }

/**
 * Split the board of /uu-dai into its two blocks (brief item 14):
 * "Ưu đãi tour Minh Việt" (no partner block) and "Ưu đãi từ đối tác".
 * Ended partner offers are left out: only valid partner offers are listed.
 */
export function splitBySource<T extends Item>(deals: T[]): { own: T[]; partner: T[] } {
  return {
    own: deals.filter((d) => !d.deal.partner),
    partner: deals.filter((d) => d.deal.partner && d.state !== 'ended'),
  }
}
