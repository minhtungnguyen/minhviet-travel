import { z } from 'zod'

/**
 * Shared data model for the "showroom" product pages (Combo, Vé vui chơi,
 * and any other quote-based product tab). A product here is something the
 * visitor browses and then asks Minh Việt to quote. There is deliberately
 * no price field: prices depend on travel date, group size and season, so
 * they are given in the quote, never printed on the page.
 *
 * The same schema validates the code seed (lib/showroom/*-catalog.ts) and
 * any product JSON an editor publishes through the CMS (see
 * lib/showroom/cms-overrides.ts), so a bad CMS entry can never break a page.
 */

export const showroomImageSchema = z.object({
  src: z.string().min(1),
  alt: z.string().min(1),
  /** Local photo used if a remote (partner CDN) `src` fails to load. */
  fallbackSrc: z.string().startsWith('/').optional(),
  /** Required for photos under CC BY / CC BY-SA: shown as a small caption on the image. */
  credit: z
    .object({
      author: z.string().min(1),
      license: z.string().min(1),
      url: z.string().url(),
    })
    .optional(),
})

export const showroomSourceSchema = z.object({
  label: z.string().min(1),
  url: z.string().url(),
  /** ISO date the fact was checked against this source. */
  checkedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

export const showroomFaqSchema = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
})

export const showroomFactSchema = z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})

export const showroomDestinationSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  region: z.string().min(1),
  tagline: z.string().min(1),
  /** Optional: destinations without a real photo get a bright illustrated tile. */
  image: showroomImageSchema.optional(),
  order: z.number().int(),
})

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/)

/** Per-product color mood (e.g. a park's own colors). Light tints are derived in the UI. */
export const showroomThemeSchema = z.object({ from: hexColor, to: hexColor })

export const showroomProductSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  destinationSlug: z.string().regex(/^[a-z0-9-]+$/),
  /** Operator or brand, e.g. "Sun World", "VinWonders". */
  provider: z.string().optional(),
  /** Short badge such as "Cáp treo", "Công viên chủ đề", "3N2Đ". */
  badge: z.string().min(1),
  summary: z.string().min(1),
  image: showroomImageSchema.optional(),
  highlights: z.array(z.string().min(1)).min(1),
  /** What a Minh Việt quote for this product usually covers. */
  includes: z.array(z.string().min(1)).default([]),
  /** Longer description, one paragraph per entry. */
  description: z.array(z.string().min(1)).default([]),
  /** Verifiable facts (length, height, hours...). Each must be backed by `sources`. */
  facts: z.array(showroomFactSchema).default([]),
  goodFor: z.array(z.string().min(1)).default([]),
  notes: z.array(z.string().min(1)).default([]),
  faqs: z.array(showroomFaqSchema).default([]),
  sources: z.array(showroomSourceSchema).default([]),
  theme: showroomThemeSchema.optional(),
  /** Operator logo (partner material). */
  logo: showroomImageSchema.optional(),
  gallery: z.array(showroomImageSchema).default([]),
  /** Signature experiences shown as cards on the detail page. */
  experiences: z.array(z.object({ title: z.string().min(1), text: z.string().min(1) })).default([]),
  /** Deep link on the external booking site; defaults to the site's home page. */
  bookingPath: z.string().startsWith('/').optional(),
  featured: z.boolean().default(false),
  order: z.number().int(),
  status: z.enum(['published', 'draft']).default('published'),
})

export const showroomCatalogSchema = z.object({
  destinations: z.array(showroomDestinationSchema),
  products: z.array(showroomProductSchema),
})

export type ShowroomImage = z.infer<typeof showroomImageSchema>
export type ShowroomSource = z.infer<typeof showroomSourceSchema>
export type ShowroomFaq = z.infer<typeof showroomFaqSchema>
export type ShowroomTheme = z.infer<typeof showroomThemeSchema>
export type ShowroomDestination = z.infer<typeof showroomDestinationSchema>
export type ShowroomProduct = z.infer<typeof showroomProductSchema>
export type ShowroomCatalog = z.infer<typeof showroomCatalogSchema>
/** Input shape (defaults optional) used by the seed files. */
export type ShowroomCatalogInput = z.input<typeof showroomCatalogSchema>
export type ShowroomProductInput = z.input<typeof showroomProductSchema>

export type ShowroomKind = 'combo' | 've-vui-choi'
