import { z } from 'zod'

/**
 * Ảnh bìa thương hiệu (owner 22/12/2026): every AI draft gets its own cover
 * drawn on a Minh Việt template, like company letterhead: the header and
 * colours never change, only the title, category and date.
 *
 * - Mẫu "Bản tin": brand background, no photo (used when no photo fits).
 * - Mẫu "Ảnh + khung": one of Minh Việt's own photos from the "Kho ảnh bìa"
 *   below, framed in gold with the title band.
 *
 * Owner rule: a photo is used ONLY when its place label matches the place of
 * the article exactly. Lan Hạ never goes on a Ninh Bình story; no match →
 * "Bản tin". Photos labelled "Chung" (no recognisable place: passports,
 * planes, a group in a lobby) may go on articles with no place.
 *
 * Admin → Nội dung trang → "Ảnh bìa thương hiệu". No migration.
 */

export const BRAND_COVER_CMS_KEY = 'anh-bia-thuong-hieu'

/** Place label for photos that show no recognisable place. */
export const GENERAL_PLACE = 'Chung'

const photoSchema = z.object({
  src: z.string().trim().min(1).max(1000),
  alt: z.string().trim().max(200),
  /** Địa danh: "Cát Bà – Lan Hạ", "Ninh Bình"… or "Chung". Matched exactly (accents and case ignored); empty = never used. */
  place: z.string().trim().max(80),
  /** Only for photos that are not Minh Việt's own (CC licence etc.). */
  credit: z.string().trim().max(200).optional(),
})
export type BrandCoverPhoto = z.infer<typeof photoSchema>

export const brandCoverContentSchema = z.object({
  settings: z.object({
    /** AI drafts get a brand cover (otherwise no cover, staff pick one). */
    useForAiDrafts: z.boolean(),
    /** Gold label in front of the category name on "Bản tin", e.g. "Bản tin". Empty = category only. */
    newsLabel: z.string().trim().max(30),
    /** Line in the footer, left side. */
    footerLeft: z.string().trim().max(60),
  }),
  photos: z.array(photoSchema).max(400),
})
export type BrandCoverContent = z.infer<typeof brandCoverContentSchema>

export const brandCoverSectionLabels: Record<keyof BrandCoverContent, string> = {
  settings: 'Cài đặt ảnh bìa',
  photos: 'Kho ảnh bìa (ảnh đẹp của Minh Việt, gắn nhãn địa danh)',
}

export const brandCoverContentSeed: BrandCoverContent = {
  settings: { useForAiDrafts: true, newsLabel: 'Bản tin', footerLeft: 'minhviettravel.com' },
  photos: [{ src: '/images/anh-bia/cat-ba-lan-ha-kayak.webp', alt: 'Đoàn khách chèo kayak ở bãi cát trong vịnh Lan Hạ, Cát Bà', place: 'Cát Bà – Lan Hạ' }],
}
