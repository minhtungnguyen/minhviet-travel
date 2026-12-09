import type { Deal } from '@/modules/content/schemas/deal.schema'
import type { DealState } from '@/lib/deals/deal-status'
import { partnerKind } from '@/lib/deals/partner-kind'

type Item = { deal: Deal; state: DealState }

/**
 * Split the board of /uu-dai into its three blocks:
 * "Ưu đãi tour Minh Việt" (no partner block), "Ưu đãi từ nhà cung cấp"
 * (hãng bay, khách sạn, khu vui chơi…) and "Ưu đãi từ đối tác" (businesses
 * of other trades). Ended supplier/partner offers are left out.
 */
export function splitBySource<T extends Item>(deals: T[]): { own: T[]; supplier: T[]; partner: T[] } {
  const external = deals.filter((d) => d.deal.partner && d.state !== 'ended')
  return {
    own: deals.filter((d) => !d.deal.partner),
    supplier: external.filter((d) => partnerKind(d.deal.partner!) === 'nha-cung-cap'),
    partner: external.filter((d) => partnerKind(d.deal.partner!) === 'doi-tac'),
  }
}
