import { z } from 'zod'
import { PROPERTY_TYPES, STAR_BASES, hotelSpecSchema } from '@/lib/showroom/hotel-spec'

/**
 * One contract for both showrooms (Du thuyền + Khách sạn). The same shape
 * is used by the code seed (`lib/showroom/showroom-seed.ts`), by rows read
 * from `showroom_items` / `showroom_areas` (database/migrations/
 * 0022_showroom.sql) and by the admin form. Rows from the database are
 * parsed with these schemas before rendering, so a bad row is skipped
 * instead of breaking the page.
 *
 * Deliberately no price field: the showroom is a display window, every
 * call to action asks for a quote (see the thread decision, 2026-11-29).
 */

export const showroomKindSchema = z.enum(['CRUISE', 'HOTEL'])
export type ShowroomKind = z.infer<typeof showroomKindSchema>

export const showroomStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED'])
export type ShowroomStatus = z.infer<typeof showroomStatusSchema>

const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang')

export const showroomImageSchema = z.object({
  src: z.string().trim().min(1),
  alt: z.string().trim().min(1),
  /** Who owns the photo / where it may be used, e.g. "Ảnh do Ambassador Cruise cung cấp". */
  credit: z.string().trim().optional(),
  /** True for a stand-in photo of the area, not of this ship/hotel. Shown with an "Ảnh minh họa" tag. */
  illustrative: z.boolean().default(false),
})

export const showroomFactSchema = z.object({
  label: z.string().trim().min(1),
  value: z.string().trim().min(1),
})

export const showroomRoomTypeSchema = z.object({
  name: z.string().trim().min(1),
  /** Free text so "26 m²", "22–26 m²" or "Ban công riêng" all fit. */
  size: z.string().trim().optional(),
  description: z.string().trim().optional(),
})

export const showroomItineraryStopSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().optional(),
})

export const showroomSourceSchema = z.object({
  label: z.string().trim().min(1),
  url: z.string().trim().url(),
})

export const showroomLocationSchema = z.object({
  address: z.string().trim().optional(),
  /** Cruises: departure pier. Hotels: transfer note (cano, sân bay...). */
  departure: z.string().trim().optional(),
  mapUrl: z.string().trim().url().optional(),
})

export const showroomAreaSchema = z.object({
  id: z.string().min(1),
  kind: showroomKindSchema,
  slug: slugSchema,
  name: z.string().trim().min(1),
  /** Hotels only: the macro region the area belongs to ("Miền Bắc", ...). */
  region: z.string().trim().optional(),
  description: z.string().trim().optional(),
  /** Wide banner photo for the area section. Falls back to an item photo. */
  coverImage: z.string().trim().optional(),
  position: z.number().int(),
})
export type ShowroomArea = z.infer<typeof showroomAreaSchema>

export const showroomItemSchema = z.object({
  id: z.string().min(1),
  kind: showroomKindSchema,
  areaId: z.string().min(1),
  slug: slugSchema,
  name: z.string().trim().min(1),
  /** Short line under the name, e.g. "Du thuyền 5 sao · 46 cabin". */
  tagline: z.string().trim().optional(),
  summary: z.string().trim().min(1),
  /** Plain text, paragraphs separated by a blank line. Never HTML. */
  description: z.string().trim().optional(),
  /** "Du thuyền 5 sao", "Resort 5 sao", ... shown as a badge. */
  classLabel: z.string().trim().optional(),
  facts: z.array(showroomFactSchema).default([]),
  amenities: z.array(z.string().trim().min(1)).default([]),
  roomTypes: z.array(showroomRoomTypeSchema).default([]),
  itinerary: z.array(showroomItineraryStopSchema).default([]),
  location: showroomLocationSchema.default({}),
  gallery: z.array(showroomImageSchema).default([]),
  sources: z.array(showroomSourceSchema).default([]),
  /** Internal note for staff: which figures still need confirming. Never rendered publicly. */
  verificationNote: z.string().trim().optional(),
  isFeatured: z.boolean().default(false),
  position: z.number().int().default(0),
  status: showroomStatusSchema,
  seoTitle: z.string().trim().optional(),
  seoDescription: z.string().trim().optional(),
  updatedAt: z.string().optional(),
  // Thẻ thông số khách sạn (migration 0054). Hotels only; cruises leave them empty.
  propertyType: z.enum(PROPERTY_TYPES).optional(),
  starRating: z.number().int().min(1).max(5).optional(),
  starBasis: z.enum(STAR_BASES).optional(),
  spec: hotelSpecSchema.default(() => hotelSpecSchema.parse({})),
  /** Staff only (no anon grant): main supplier + internal code KS_<KÝ HIỆU>_001. */
  supplierId: z.string().uuid().optional(),
  internalCode: z.string().regex(/^(KS|DT)_[A-Z0-9]{2,10}_[0-9]{3,4}$/).optional(),
})
export type ShowroomItem = z.infer<typeof showroomItemSchema>

/** What the admin form submits (no id/timestamps; the server assigns those). */
export const showroomItemInputSchema = showroomItemSchema
  .omit({ id: true, updatedAt: true })
  .extend({ websiteId: z.string().uuid() })
export type ShowroomItemInput = z.infer<typeof showroomItemInputSchema>

export const showroomAreaInputSchema = showroomAreaSchema
  .omit({ id: true })
  .extend({ websiteId: z.string().uuid() })
export type ShowroomAreaInput = z.infer<typeof showroomAreaInputSchema>

/** Editing an existing area in the admin. The slug stays fixed: it is the #anchor other pages link to. */
export const showroomAreaUpdateSchema = showroomAreaSchema
  .pick({ name: true, region: true, description: true, coverImage: true, position: true })
  .extend({ websiteId: z.string().uuid() })
export type ShowroomAreaUpdate = z.infer<typeof showroomAreaUpdateSchema>
