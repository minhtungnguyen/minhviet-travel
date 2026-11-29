import { z } from 'zod'
import type { VisaCatalogCountry, VisaCatalogRegion, VisaCatalogService, VisaSupportService } from '@/lib/visa/visa-catalog'

/**
 * Shapes for the `visa_catalog_entries` table
 * (database/migrations/0025_visa_catalog.sql), shared by the public page
 * reader and the Admin → Danh mục visa form. Pure: no server imports, so
 * it is unit-tested directly.
 */

export const VISA_CATALOG_REGION_IDS = [
  'dong-a',
  'dong-nam-a-nam-a',
  'chau-au',
  'chau-my',
  'chau-dai-duong',
  'trung-dong',
  'chau-phi',
] as const satisfies readonly VisaCatalogRegion[]

export const VISA_CATALOG_KINDS = ['COUNTRY', 'FOREIGNER_SERVICE'] as const
export type VisaCatalogKind = (typeof VISA_CATALOG_KINDS)[number]
export type VisaCatalogStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Tối đa ${max} ký tự.`)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null)

const serviceSchema = z.object({
  name: z.string().trim().min(2, 'Tên loại visa quá ngắn.').max(160, 'Tên loại visa tối đa 160 ký tự.'),
  stay: optionalText(240),
})

/** Rejects text that looks like a price, so agent prices cannot slip onto the public site. */
const PRICE_PATTERN = /(\$|\busd\b|\bvn[dđ]\b|đồng|\beur\b|\d[\d.,]*\s*(k|tr|triệu|nghìn|ngàn|đ)(?![a-zà-ỹ]))/i

export function looksLikePrice(text: string) {
  return PRICE_PATTERN.test(text)
}

const noPrice = (value: string | null) => !value || !looksLikePrice(value)
const NO_PRICE_MESSAGE = 'Không ghi giá trên website. Khách bấm "Nhận báo giá" để được báo giá.'

export const visaCatalogEntryInputSchema = z
  .object({
    kind: z.enum(VISA_CATALOG_KINDS),
    name: z.string().trim().min(2, 'Tên quá ngắn.').max(120, 'Tên tối đa 120 ký tự.'),
    slug: z
      .string()
      .trim()
      .max(80)
      .regex(/^[a-z0-9-]*$/, 'Mã chỉ gồm chữ thường không dấu, số và dấu gạch ngang.')
      .optional()
      .default(''),
    region: z.enum(VISA_CATALOG_REGION_IDS).nullable().optional().default(null),
    processing: optionalText(200),
    applyNote: optionalText(300),
    summary: optionalText(400),
    services: z.array(serviceSchema).max(20, 'Tối đa 20 loại visa mỗi nước.').default([]),
    imageSrc: optionalText(500).refine((v) => !v || v.startsWith('/') || v.startsWith('https://'), 'Ảnh phải là đường dẫn /... hoặc https://...'),
    imageAlt: optionalText(200),
    isEvisa: z.boolean().default(false),
    status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).default('ACTIVE'),
  })
  .superRefine((entry, ctx) => {
    if (entry.kind === 'COUNTRY') {
      if (!entry.region) ctx.addIssue({ code: 'custom', path: ['region'], message: 'Chọn khu vực cho nước này.' })
      if (entry.services.length === 0) ctx.addIssue({ code: 'custom', path: ['services'], message: 'Thêm ít nhất một loại visa.' })
      if (entry.imageSrc && !entry.imageAlt) ctx.addIssue({ code: 'custom', path: ['imageAlt'], message: 'Thêm mô tả ảnh.' })
    } else if (!entry.summary) {
      ctx.addIssue({ code: 'custom', path: ['summary'], message: 'Thêm mô tả ngắn cho dịch vụ.' })
    }
    const texts = [entry.name, entry.processing, entry.applyNote, entry.summary, ...entry.services.flatMap((s) => [s.name, s.stay])]
    if (!texts.every(noPrice)) ctx.addIssue({ code: 'custom', path: ['services'], message: NO_PRICE_MESSAGE })
  })

export type VisaCatalogEntryInput = z.input<typeof visaCatalogEntryInputSchema>
export type VisaCatalogEntryParsed = z.output<typeof visaCatalogEntryInputSchema>

/** Row as stored, read back through RLS. */
const rowSchema = z.object({
  id: z.string(),
  kind: z.enum(VISA_CATALOG_KINDS),
  slug: z.string(),
  name: z.string(),
  region: z.string().nullable(),
  processing: z.string().nullable(),
  apply_note: z.string().nullable(),
  summary: z.string().nullable(),
  services: z.array(z.object({ name: z.string(), stay: z.string().nullable().optional() })),
  image_src: z.string().nullable(),
  image_alt: z.string().nullable(),
  is_evisa: z.boolean(),
  position: z.number(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']),
})

export type VisaCatalogRow = z.infer<typeof rowSchema>

export const VISA_CATALOG_COLUMNS =
  'id, kind, slug, name, region, processing, apply_note, summary, services, image_src, image_alt, is_evisa, position, status'

export function parseVisaCatalogRow(row: unknown): VisaCatalogRow | null {
  const parsed = rowSchema.safeParse(row)
  return parsed.success ? parsed.data : null
}

const isRegion = (value: string | null): value is VisaCatalogRegion =>
  value !== null && (VISA_CATALOG_REGION_IDS as readonly string[]).includes(value)

export function rowToCountry(row: VisaCatalogRow): VisaCatalogCountry | null {
  if (row.kind !== 'COUNTRY' || !isRegion(row.region) || row.services.length === 0) return null
  return {
    id: row.slug,
    country: row.name,
    region: row.region,
    processing: row.processing ?? undefined,
    apply: row.apply_note ?? undefined,
    services: row.services.map((s) => ({ name: s.name, stay: s.stay ?? undefined })),
    image: row.image_src ? { src: row.image_src, alt: row.image_alt ?? row.name } : undefined,
    isEvisa: row.is_evisa || undefined,
  }
}

export function rowToSupportService(row: VisaCatalogRow): VisaSupportService | null {
  if (row.kind !== 'FOREIGNER_SERVICE') return null
  return { title: row.name, text: row.summary ?? '' }
}

/** Code copy → table row, for "Nạp danh mục hiện có vào CMS". */
export function countryToInput(country: VisaCatalogCountry): VisaCatalogEntryInput {
  return {
    kind: 'COUNTRY',
    name: country.country,
    slug: country.id,
    region: country.region,
    processing: country.processing ?? null,
    applyNote: country.apply ?? null,
    services: country.services.map((s) => ({ name: s.name, stay: s.stay ?? null })),
    imageSrc: country.image?.src ?? null,
    imageAlt: country.image?.alt ?? null,
    isEvisa: Boolean(country.isEvisa),
    status: 'ACTIVE',
  }
}

export function supportServiceToInput(service: VisaSupportService, slug: string): VisaCatalogEntryInput {
  return { kind: 'FOREIGNER_SERVICE', name: service.title, slug, summary: service.text, status: 'ACTIVE' }
}

/* ------------------------------------------------------------------ */
/* Services textarea: one visa type per line, "Tên | Lưu trú"          */
/* ------------------------------------------------------------------ */

export function servicesToText(services: { name: string; stay?: string | null }[]) {
  return services.map((s) => (s.stay ? `${s.name} | ${s.stay}` : s.name)).join('\n')
}

export function textToServices(text: string): VisaCatalogService[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, ...rest] = line.split('|')
      const stay = rest.join('|').trim()
      return stay ? { name: name.trim(), stay } : { name: name.trim() }
    })
}
