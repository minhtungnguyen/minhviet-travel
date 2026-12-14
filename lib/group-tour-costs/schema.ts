import { z } from 'zod'

const money = z.number().int().min(0).max(10_000_000_000).optional()
const note = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined))

/** Giá vốn (migration 0052, group_tour_costs). departureId empty = giá vốn chung cả tour. */
export const groupTourCostInputSchema = z.object({
  departureId: z.string().uuid().optional(),
  costAdult: money,
  costChild: money,
  costInfant: money,
  costSingleSupplement: money,
  commissionNote: note(1000),
  note: note(2000),
})
export type GroupTourCostInput = z.infer<typeof groupTourCostInputSchema>

export type GroupTourCost = {
  id: string
  tourId: string
  departureId?: string
  costAdult?: number
  costChild?: number
  costInfant?: number
  costSingleSupplement?: number
  commissionNote?: string
  note?: string
  updatedAt?: string
}

/** Lãi gộp mỗi khách người lớn = giá bán − giá vốn; undefined when either is missing. */
export function marginOf(sell: number | undefined, cost: number | undefined) {
  if (sell === undefined || cost === undefined) return undefined
  const amount = sell - cost
  return { amount, percent: sell > 0 ? Math.round((amount / sell) * 1000) / 10 : 0 }
}

/** The cost that applies to a departure: its own row, else the tour default. */
export function costFor(costs: GroupTourCost[], departureId: string | undefined) {
  return (departureId ? costs.find((c) => c.departureId === departureId) : undefined) ?? costs.find((c) => !c.departureId)
}
