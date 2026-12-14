import { describe, expect, it } from 'vitest'
import { emptyDeparture, parseMoneyInput, updateDeparture, updateTour } from '@/components/admin/ai-import/extraction-form'
import { aiExtractionSchema, type AiExtraction } from '@/lib/ai-import/group-tours/ai-schema'

const extraction = (): AiExtraction =>
  ({
    fileNote: null,
    tours: [
      { name: 'A', summary: 'Gọi 0912 345 678', departures: [{ ...emptyDeparture(), departureDate: '2027-01-15', priceAdult: 1, dateQuote: '15/01' }] },
      { name: 'B', summary: 'x', departures: [] },
    ],
  }) as unknown as AiExtraction

describe('review form helpers', () => {
  it('reads money typed with dots, commas or spaces', () => {
    expect(parseMoneyInput('14.490.000')).toBe(14_490_000)
    expect(parseMoneyInput('14,490,000 đ')).toBe(14_490_000)
    expect(parseMoneyInput('')).toBeNull()
  })
  it('changes one tour and one departure without touching the others', () => {
    const before = extraction()
    const fixed = updateTour(before, 0, { summary: 'Liên hệ Minh Việt' })
    const priced = updateTour(fixed, 0, updateDeparture(fixed.tours[0], 0, { priceAdult: 14_490_000 }))
    expect(priced.tours[0].summary).toBe('Liên hệ Minh Việt')
    expect(priced.tours[0].departures[0].priceAdult).toBe(14_490_000)
    expect(priced.tours[1]).toBe(before.tours[1])
    expect(before.tours[0].summary).toBe('Gọi 0912 345 678')
  })
  it('a new empty departure fits the AI draft format', () => {
    expect(aiExtractionSchema.shape.tours.element.shape.departures.element.safeParse(emptyDeparture()).success).toBe(true)
  })
})
