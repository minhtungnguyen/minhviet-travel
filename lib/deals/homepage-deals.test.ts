import { describe, expect, it } from 'vitest'
import { pickHomepageDeals } from '@/lib/deals/homepage-deals'
import type { DealState } from '@/lib/deals/deal-status'
import type { Deal } from '@/modules/content/schemas/deal.schema'

const item = (id: string, state: DealState, deal: Partial<Deal> = {}) => ({ id, state, deal: { isSample: false, ...deal } as Deal })
const partner = { name: 'Hãng bay' } as Deal['partner']

describe('pickHomepageDeals', () => {
  it('keeps running, real offers only', () => {
    const picked = pickHomepageDeals([item('a', 'active'), item('b', 'ended'), item('c', 'upcoming'), item('d', 'active', { isSample: true })], 1)
    expect(picked.map((d) => d.id)).toEqual(['a'])
  })

  it('puts own tours before supplier offers and stops at three', () => {
    const picked = pickHomepageDeals([item('s1', 'active', { partner }), item('s2', 'active', { partner }), item('own1', 'active'), item('own2', 'active')], 2)
    expect(picked.map((d) => d.id)).toEqual(['own1', 'own2', 's1'])
  })

  it('shows nothing below the minimum, counting running real offers only', () => {
    const one = [item('a', 'active'), item('b', 'ended'), item('c', 'active', { isSample: true })]
    expect(pickHomepageDeals(one, 2)).toEqual([])
    expect(pickHomepageDeals([...one, item('d', 'active')], 2).map((d) => d.id)).toEqual(['a', 'd'])
  })
})
