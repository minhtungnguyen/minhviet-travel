import { z } from 'zod'

/** Trợ lý bán hàng: shared shapes. Client-safe, no database. */

export const PRODUCT_KINDS = ['group_tour', 'hotel', 'cruise', 'combo'] as const
export type ProductKind = (typeof PRODUCT_KINDS)[number]
export const KIND_LABEL: Record<ProductKind, string> = { group_tour: 'Tour ghép', hotel: 'Khách sạn', cruise: 'Du thuyền', combo: 'Combo' }

export const CHANNELS = ['zalo', 'phone', 'facebook', 'email', 'web', 'other'] as const
export type Channel = (typeof CHANNELS)[number]
export const CHANNEL_LABEL: Record<Channel, string> = { zalo: 'Zalo', phone: 'Điện thoại', facebook: 'Facebook', email: 'Email', web: 'Form trên web', other: 'Kênh khác' }

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const shortLines = (max: number, length: number) =>
  z
    .array(z.string())
    .catch([])
    .transform((list) => list.map((v) => v.trim().slice(0, length)).filter(Boolean).slice(0, max))
const count = (max: number) => z.number().int().min(0).max(max).nullable().catch(null)

/**
 * What the customer wants. The AI fills it, staff may correct it. A field the
 * AI wrote badly becomes "unknown" rather than failing the whole answer.
 */
export const needSchema = z.object({
  summary: z.string().catch('').transform((v) => v.trim().slice(0, 160)),
  destinations: shortLines(6, 60),
  /** Places we sell in the same area as a destination we do not sell. */
  nearby: shortLines(6, 60),
  /** Only a plane ticket, no tour or hotel: staff looks the fare up, there is no product to offer. */
  flightOnly: z.boolean().catch(false),
  kinds: z
    .array(z.string())
    .catch([])
    .transform((list) => list.filter((k): k is ProductKind => (PRODUCT_KINDS as readonly string[]).includes(k))),
  adults: count(500),
  /** Age of each child; null = the customer did not say. */
  childAges: z.array(z.number().min(0).max(17).nullable().catch(null)).max(40).catch([]),
  dateFrom: isoDate.nullable().catch(null),
  dateTo: isoDate.nullable().catch(null),
  days: count(60),
  budgetPerPerson: count(2_000_000_000),
  departureCity: z.string().nullable().catch(null).transform((v) => v?.trim().slice(0, 60) || null),
  wishes: shortLines(8, 120),
  /** A company, a school or friends who want a tour of their own. */
  privateGroup: z.boolean().catch(false),
  /** What staff should ask next, most important first. */
  questions: shortLines(4, 160),
})
export type Need = z.output<typeof needSchema>

export const guestCount = (need: Pick<Need, 'adults' | 'childAges'>) => (need.adults ?? 0) + need.childAges.length

/** Kept for staff and for the price check; left out of the first message. */
export const SINGLE_ROOM = 'phụ thu phòng đơn'

export type PriceLine = { label: string; amount: number }
export type Offer = {
  id: string
  /** null = no fixed date (hotel, cruise, weekly tour whose day is agreed when booking). */
  date: string | null
  returnDate: string | null
  prices: PriceLine[]
  /** Lowest adult price: what the budget is compared with. */
  from: number | null
  /** "Tạm tính" for this customer's party, worked out by code; null when an age or a price is missing. */
  total: { label: string; amount: number } | null
  /** The supplier must be asked for seats first; the message says we are checking. */
  ask?: boolean
  /** Something staff must know about this date. */
  note: string
}

export type Candidate = {
  ref: string
  kind: ProductKind
  name: string
  path: string
  pdfPath: string | null
  duration: string
  from: string
  /** Facts the AI may use to explain the choice. */
  facts: string[]
  offers: Offer[]
  /** Where it does not match the wish: "Ngoài khoảng ngày khách muốn". */
  mismatches: string[]
}

/** A candidate as shown and stored: which date, why, and whether it goes in the message. */
export type Option = Candidate & { offerId: string | null; reason: string; pitch: string; selected: boolean }

export type Suggestion = {
  options: Option[]
  opening: string
  closing: string
  /** Nothing on sale at the place asked for: `options` holds only products of the same area, or nothing. */
  nothingFits: boolean
  /** Day the prices were read from the web. */
  pricedOn: string
}

export const offerOf = (o: Pick<Option, 'offers' | 'offerId'>): Offer | null => o.offers.find((x) => x.id === o.offerId) ?? null
