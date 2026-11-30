import { z } from 'zod'

/**
 * Partner brands shown as a logo strip (homepage, About, service pages).
 * Like the "official dealer" plaques on a showroom wall: one board in
 * Admin, every page reads from it, and a plaque without artwork yet
 * shows the brand name until the logo arrives.
 */

export const PARTNER_CATEGORIES = ['AIRLINE', 'HOTEL', 'CRUISE', 'RESTAURANT', 'TRANSPORT', 'ATTRACTION', 'INSURANCE', 'OTHER'] as const
export type PartnerCategory = (typeof PARTNER_CATEGORIES)[number]

export const CATEGORY_LABEL: Record<PartnerCategory, string> = {
  AIRLINE: 'Hãng hàng không',
  HOTEL: 'Khách sạn & resort',
  CRUISE: 'Du thuyền',
  RESTAURANT: 'Nhà hàng',
  TRANSPORT: 'Vận chuyển',
  ATTRACTION: 'Khu vui chơi',
  INSURANCE: 'Bảo hiểm',
  OTHER: 'Đối tác khác',
}

export type Partner = {
  id: string
  name: string
  category: PartnerCategory
  logoUrl: string | null
  websiteUrl: string | null
  showOnHome: boolean
  position: number
}

export type PartnerRow = {
  id: string
  name: string
  category: PartnerCategory
  logo_url: string | null
  website_url: string | null
  show_on_home: boolean
  position: number
}

export const PUBLIC_PARTNER_COLUMNS = 'id, name, category, logo_url, website_url, show_on_home, position'

export const rowToPartner = (r: PartnerRow): Partner => ({
  id: r.id,
  name: r.name,
  category: r.category,
  logoUrl: r.logo_url || null,
  websiteUrl: r.website_url || null,
  showOnHome: r.show_on_home,
  position: r.position,
})

/**
 * Starting list, used until Admin has partners (and seeded into the table
 * by database/seeds/0020_partners.sql). Names only: logos are uploaded in
 * Admin → Đối tác from each brand's official artwork.
 */
const seed = (category: PartnerCategory, names: string[], homeCount: number): Partner[] =>
  names.map((name, i) => ({
    id: `seed-${category.toLowerCase()}-${i}`,
    name,
    category,
    logoUrl: null,
    websiteUrl: null,
    showOnHome: i < homeCount,
    position: i,
  }))

export const PARTNER_SEED: Partner[] = [
  ...seed('AIRLINE', ['Vietnam Airlines', 'Vietjet Air', 'Bamboo Airways', 'Vietravel Airlines', 'Singapore Airlines', 'Korean Air', 'ANA', 'Qatar Airways', 'Emirates'], 4),
  ...seed('HOTEL', ['Vinpearl', 'Marriott', 'Accor', 'InterContinental', 'Novotel', 'Pullman', 'Mường Thanh', 'Mövenpick'], 4),
  ...seed('CRUISE', ['Ambassador Cruise', 'Halora Holdings'], 2),
  ...seed('ATTRACTION', ['Sun World', 'VinWonders', 'TTC World', 'NovaWorld Phan Thiết', 'Happy Land Mộc Châu'], 2),
  ...seed('INSURANCE', ['Bảo hiểm DBV'], 1),
]

const CATEGORY_ORDER = new Map(PARTNER_CATEGORIES.map((c, i) => [c, i]))

export function sortPartners(list: Partner[]): Partner[] {
  return [...list].sort(
    (a, b) => (CATEGORY_ORDER.get(a.category) ?? 0) - (CATEGORY_ORDER.get(b.category) ?? 0) || a.position - b.position || a.name.localeCompare(b.name, 'vi'),
  )
}

/** Homepage strip: partners marked for the homepage, interleaved by category so no group dominates. */
export function homepagePartners(list: Partner[]): Partner[] {
  const groups = PARTNER_CATEGORIES.map((c) => sortPartners(list.filter((p) => p.category === c && p.showOnHome)))
  const out: Partner[] = []
  for (let i = 0; groups.some((g) => g[i]); i++) for (const g of groups) if (g[i]) out.push(g[i])
  return out
}

export function groupByCategory(list: Partner[]): { category: PartnerCategory; label: string; partners: Partner[] }[] {
  return PARTNER_CATEGORIES.map((category) => ({
    category,
    label: CATEGORY_LABEL[category],
    partners: sortPartners(list.filter((p) => p.category === category)),
  })).filter((g) => g.partners.length > 0)
}

// Admin input -------------------------------------------------------------------

export const partnerInputSchema = z.object({
  name: z.string().trim().min(1, 'Nhập tên đối tác.').max(120),
  category: z.enum(PARTNER_CATEGORIES),
  logoUrl: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^(\/|https?:\/\/)/.test(v), 'Logo phải là đường dẫn bắt đầu bằng / hoặc https://'),
  websiteUrl: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^https?:\/\//.test(v), 'Trang web phải bắt đầu bằng https://'),
  showOnHome: z.boolean().default(true),
  position: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
})

export type PartnerInput = z.input<typeof partnerInputSchema>

// Full-row grid ------------------------------------------------------------------

export type FullRowGrid = {
  /** Columns actually used (fewer than asked when there are fewer logos than one row). */
  columns: number
  /** How many logos this screen size shows: whole rows only. */
  visible: number
}

/**
 * Like tiles on a showroom wall: fill whole rows and leave the odd ones out
 * rather than end on a half-empty row. 11 logos at 5 per row shows 10;
 * at most `rows` rows. Fewer logos than one row: one row, all of them.
 */
export function fullRowGrid(total: number, columns: number, rows: number): FullRowGrid {
  const cols = Math.max(1, Math.floor(columns))
  const maxRows = Math.max(1, Math.floor(rows))
  if (total <= 0) return { columns: cols, visible: 0 }
  if (total < cols) return { columns: total, visible: total }
  return { columns: cols, visible: Math.min(maxRows, Math.floor(total / cols)) * cols }
}

/** Homepage order: logos that have artwork come first, so a trimmed row drops name-only tiles. */
export function logosFirst(list: Partner[]): Partner[] {
  return [...list.filter((p) => p.logoUrl), ...list.filter((p) => !p.logoUrl)]
}
