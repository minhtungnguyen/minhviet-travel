import { describe, expect, it } from 'vitest'
import { costFor, groupTourCostInputSchema, marginOf } from '@/lib/group-tour-costs/schema'
import { parseHotels, specCardPayload, toSpecCardForm } from '@/components/admin/group-tours/spec-card-editor'

describe('giá vốn tour ghép', () => {
  it('computes lãi gộp per adult', () => {
    expect(marginOf(16_490_000, 14_000_000)).toEqual({ amount: 2_490_000, percent: 15.1 })
    expect(marginOf(10_000_000, undefined)).toBeUndefined()
  })
  it('uses the departure row first, then the tour default', () => {
    const costs = [
      { id: '1', tourId: 't', costAdult: 10 },
      { id: '2', tourId: 't', departureId: 'd1', costAdult: 12 },
    ]
    expect(costFor(costs, 'd1')?.costAdult).toBe(12)
    expect(costFor(costs, 'd2')?.costAdult).toBe(10)
  })
  it('refuses negative cost and empty notes become undefined', () => {
    expect(groupTourCostInputSchema.safeParse({ costAdult: -1 }).success).toBe(false)
    expect(groupTourCostInputSchema.parse({ costAdult: 5, commissionNote: '  ' }).commissionNote).toBeUndefined()
  })
})

describe('thẻ thông số', () => {
  it('parses hotel lines and round-trips the form', () => {
    expect(parseHotels('Holiday Inn | 4 | trung tâm\nNhà nghỉ X')).toEqual([{ name: 'Holiday Inn', stars: 4, area: 'CENTER' }, { name: 'Nhà nghỉ X' }])
    const spec = { hotels: [{ name: 'A', stars: 5, area: 'SUBURB' as const }], mainMeals: 6, shoppingStops: 0, directFlight: true, specialtyMeals: ['Vịt quay'] }
    const out = specCardPayload(toSpecCardForm({ compareGroup: 'hk-4n3d', spec }), true)
    expect(out).toEqual({ compareGroup: 'hk-4n3d', spec })
  })
  it('sends nothing before migration 0052', () => {
    expect(specCardPayload(toSpecCardForm(), false)).toEqual({})
  })
})
