import { beforeEach, describe, expect, it } from 'vitest'
import { GroupTourRepository, resetPricingColumnCache } from '@/modules/group-tours/infrastructure/group-tour.repository'

const row = { id: 't1', market: 'INTERNATIONAL', slug: 'tour-gia', name: 'Tour giả', summary: 'Tóm tắt', duration_days: 4, duration_nights: 3, region: 'Trung Quốc', status: 'PUBLISHED', position: 1, is_featured: false }

/** Fake PostgREST: refuses internal_code to anon until `granted`. */
function fakeClient(granted: boolean) {
  const selects: string[] = []
  const client = {
    from: (table: string) => {
      let result: unknown = { data: [], error: null }
      const chain: Record<string, unknown> = {
        select: (columns: string) => {
          if (table === 'group_tours') {
            selects.push(columns)
            const asksCode = columns.includes('internal_code')
            result = asksCode && !granted ? { data: null, error: { code: '42501', message: 'permission denied for table group_tours' } } : { data: [{ ...row, ...(asksCode && { internal_code: 'MV_THS_TQ_001' }) }], error: null }
          }
          return chain
        },
        then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve),
      }
      for (const m of ['eq', 'is', 'in', 'order', 'range']) chain[m] = () => chain
      return chain
    },
  }
  return { client, selects }
}

describe('listPublished: mã tour cho khách', () => {
  beforeEach(resetPricingColumnCache)

  it('returns the full code and never asks for the supplier', async () => {
    const { client, selects } = fakeClient(true)
    const [tour] = await new GroupTourRepository(client as never).listPublished('w')
    expect(tour.internalCode).toBe('MV_THS_TQ_001')
    expect(selects.join()).not.toContain('supplier_id')
  })

  it('before policies/0043 the tours still show, only without a code', async () => {
    const { client, selects } = fakeClient(false)
    const repository = new GroupTourRepository(client as never)
    const [tour] = await repository.listPublished('w')
    expect(tour).toMatchObject({ name: 'Tour giả', internalCode: undefined })
    await repository.listPublished('w')
    expect(selects.filter((c) => c.includes('internal_code'))).toHaveLength(1)
  })
})

describe('đọc đủ tour và ngày khởi hành khi dữ liệu lớn', () => {
  beforeEach(resetPricingColumnCache)

  it('pages past 1.000 tours and keeps every nested date, earliest first', async () => {
    const dates = Array.from({ length: 12 }, (_, i) => ({ id: `d${i}`, departure_date: `2027-${String(12 - i).padStart(2, '0')}-01`, status: 'OPEN' }))
    const all = Array.from({ length: 1005 }, (_, i) => ({ ...row, id: `t${i}`, slug: `tour-${i}`, group_tour_departures: dates }))
    const tables = new Set<string>()
    const client = {
      from: (table: string) => {
        tables.add(table)
        let page = all.slice(0, 1000)
        const chain: Record<string, unknown> = { then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: page, error: null }).then(resolve) }
        for (const m of ['select', 'eq', 'is', 'order']) chain[m] = () => chain
        chain.range = (from: number, to: number) => {
          page = all.slice(from, Math.min(to + 1, from + 1000))
          return chain
        }
        return chain
      },
    }
    for (const read of ['listPublished', 'listAll'] as const) {
      const tours = await new GroupTourRepository(client as never)[read]('w')
      expect(tours).toHaveLength(1005)
      expect(tours.every((t) => t.departures.length === 12)).toBe(true)
      expect(tours[1004].departures[0].departureDate).toBe('2027-01-01')
    }
    expect([...tables]).toEqual(['group_tours'])
  })
})
