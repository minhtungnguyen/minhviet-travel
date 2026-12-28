import { z } from 'zod'
import { generalStatusSchema, localeSchema, slugSchema, uuidSchema, isoTimestampSchema } from '@/shared/validation/common'
import { paginationQuerySchema } from '@/shared/validation/pagination'

/**
 * Article body = an ordered list of typed blocks, never raw HTML (same rule
 * as cms_blocks: database/migrations/0009_cms.sql). Every block is rendered
 * by a fixed React component in components/content/article-body.tsx, so
 * there is no path for an editor to inject a <script>.
 */

const text = (max: number) => z.string().trim().min(1).max(max)

export { safeHrefSchema } from '@/modules/content/schemas/safe-href'
import { safeHrefSchema } from '@/modules/content/schemas/safe-href'
import { YOUTUBE_ID } from '@/modules/content/domain/external-media'
import { dealSchema, dealLandingSchema } from '@/modules/content/schemas/deal.schema'

/** Site asset path under /public (e.g. /dest-japan.webp). Uploaded images use mediaId. */
const sitePathSchema = z.string().trim().max(500).regex(/^\/(?!\/)[A-Za-z0-9._/-]+$/, 'Image path must be a site path such as /images/x.webp')

/**
 * Length limits of the text blocks of an article body. The editor
 * (lib/content/article-body-issues.ts) checks against the same numbers so
 * staff see a Vietnamese message naming the exact block before saving.
 */
export const ARTICLE_TEXT_LIMITS = {
  paragraph: 5000,
  heading: 200,
  listItem: 1000,
  listItems: 50,
  quote: 2000,
  callout: 2000,
} as const

/**
 * Layouts of a group of images in an article (Admin → Tin tức → "Kiểu trình bày"):
 * auto = the site pairs portrait photos side by side and shows landscape
 * photos full width; stack = one photo after another; row = 2 or 3 photos
 * per row at the same height; masonry = mixed portrait/landscape grid;
 * slider = swipe through. No layout ever crops a photo.
 */
export const ARTICLE_IMAGE_LAYOUTS = ['auto', 'stack', 'row', 'masonry', 'slider'] as const
export type ArticleImageLayout = (typeof ARTICLE_IMAGE_LAYOUTS)[number]
export const ARTICLE_GALLERY_MAX_IMAGES = 24

/** Pixel size of the original photo, saved at insert time so the page knows portrait from landscape. */
const imageSizeShape = {
  width: z.number().int().positive().max(50000).optional(),
  height: z.number().int().positive().max(50000).optional(),
}

/** Page of a newspaper, station or YouTube. http is allowed: it is only opened as a link, never loaded into our page. */
const outboundUrlSchema = z.string().trim().max(1000).regex(/^https?:\/\/[^\s"'<>]+$/i, 'Link phải bắt đầu bằng https:// hoặc http://')
const calendarDateSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Ngày chưa đúng')

export const PRESS_KINDS = ['article', 'video', 'audio'] as const
export type PressKind = (typeof PRESS_KINDS)[number]

export const articleBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('paragraph'), text: text(ARTICLE_TEXT_LIMITS.paragraph) }).strict(),
  z.object({ type: z.literal('heading'), level: z.union([z.literal(2), z.literal(3)]), text: text(ARTICLE_TEXT_LIMITS.heading) }).strict(),
  z
    .object({
      type: z.literal('list'),
      ordered: z.boolean().default(false),
      items: z.array(text(ARTICLE_TEXT_LIMITS.listItem)).min(1).max(ARTICLE_TEXT_LIMITS.listItems),
    })
    .strict(),
  z
    .object({
      type: z.literal('image'),
      mediaId: uuidSchema.optional(),
      src: sitePathSchema.optional(),
      alt: text(300),
      caption: z.string().trim().max(300).optional(),
      ...imageSizeShape,
    })
    .strict()
    .refine((block) => Boolean(block.mediaId) !== Boolean(block.src), 'Image needs exactly one of mediaId or src'),
  z
    .object({
      type: z.literal('gallery'),
      images: z
        .array(
          z
            .object({
              mediaId: uuidSchema.optional(),
              src: sitePathSchema.optional(),
              alt: text(300),
              caption: z.string().trim().max(300).optional(),
              ...imageSizeShape,
            })
            .strict()
            .refine((image) => Boolean(image.mediaId) !== Boolean(image.src), 'Image needs exactly one of mediaId or src'),
        )
        .min(2)
        .max(ARTICLE_GALLERY_MAX_IMAGES),
      caption: z.string().trim().max(300).optional(),
      /** How the group is laid out on the web. Missing = 'auto' (posts saved before 12/2026). */
      layout: z.enum(ARTICLE_IMAGE_LAYOUTS).optional(),
      /** Images per row for layout 'row'. Missing = chosen from the image count. */
      perRow: z.union([z.literal(2), z.literal(3)]).optional(),
    })
    .strict(),
  z.object({ type: z.literal('quote'), text: text(ARTICLE_TEXT_LIMITS.quote), cite: z.string().trim().max(200).optional() }).strict(),
  z.object({ type: z.literal('callout'), tone: z.enum(['info', 'tip', 'warning']).default('info'), text: text(ARTICLE_TEXT_LIMITS.callout) }).strict(),
  z
    .object({
      type: z.literal('faq'),
      title: z.string().trim().max(200).optional(),
      items: z.array(z.object({ question: text(300), answer: text(3000) }).strict()).min(1).max(20),
    })
    .strict(),
  z
    .object({
      type: z.literal('cta'),
      title: text(200),
      description: z.string().trim().max(500).optional(),
      label: text(60),
      href: safeHrefSchema,
    })
    .strict(),
  /** YouTube video. Only the id is stored, so nothing but a YouTube player can ever be framed. */
  z
    .object({
      type: z.literal('video'),
      videoId: z.string().regex(YOUTUBE_ID, 'Mã video YouTube chưa đúng'),
      title: z.string().trim().max(200).optional(),
      /** Second to start from (…&t=90). */
      start: z.number().int().positive().max(86400).optional(),
      /** YouTube Shorts: upright frame. */
      vertical: z.boolean().optional(),
    })
    .strict(),
  /** Radio programme: a direct audio file plays in the post, any other link opens the station's page. */
  z
    .object({
      type: z.literal('audio'),
      url: outboundUrlSchema,
      title: text(200),
      station: z.string().trim().max(120).optional(),
      airedOn: calendarDateSchema.optional(),
    })
    .strict(),
  /** Card to a story about us on a newspaper or TV/radio site. */
  z
    .object({
      type: z.literal('press'),
      kind: z.enum(PRESS_KINDS).default('article'),
      url: outboundUrlSchema,
      title: text(300),
      outlet: text(120),
      publishedOn: calendarDateSchema.optional(),
      excerpt: z.string().trim().max(400).optional(),
    })
    .strict(),
])

export type ArticleBlock = z.infer<typeof articleBlockSchema>
export const articleBodySchema = z.array(articleBlockSchema).max(300)

export const contentSchemaTypeSchema = z.enum(['Article', 'BlogPosting', 'NewsArticle'])

export const articleCreateSchema = z
  .object({
    websiteId: uuidSchema,
    locale: localeSchema.default('vi'),
    title: text(300),
    /** Optional: generated from the title when omitted. */
    slug: slugSchema.optional(),
    primaryCategoryId: uuidSchema,
    authorId: uuidSchema.optional(),
    reviewerId: uuidSchema.optional(),
    excerpt: z.string().trim().max(500).optional(),
    body: articleBodySchema.default([]),
    featuredMediaId: uuidSchema.optional(),
    coverImagePath: sitePathSchema.optional(),
    schemaType: contentSchemaTypeSchema.default('Article'),
    isFeatured: z.boolean().default(false),
    tagIds: z.array(uuidSchema).max(30).default([]),
    /** Promotion details; only articles in the `uu-dai` category use it (see deal.schema.ts). */
    deal: dealSchema.optional(),
  })
  .strict()

export const articleUpdateSchema = articleCreateSchema
  .omit({ websiteId: true, locale: true })
  .partial()
  .extend({
    authorId: uuidSchema.nullable().optional(),
    reviewerId: uuidSchema.nullable().optional(),
    featuredMediaId: uuidSchema.nullable().optional(),
    coverImagePath: sitePathSchema.nullable().optional(),
    excerpt: z.string().trim().max(500).nullable().optional(),
    deal: dealSchema.nullable().optional(),
    /** Optimistic lock: the `updatedAt` the editor loaded. Rejected with 409 if someone saved in between. */
    expectedUpdatedAt: isoTimestampSchema.optional(),
  })
  .strict()

export const articlePublishSchema = z
  .object({
    scheduledPublishAt: isoTimestampSchema.optional(),
    /**
     * Date shown as "ngày đăng". A past date back-dates the post (e.g. news
     * first posted on Facebook); a future date keeps it off the site until
     * then, because public reads require published_at <= now().
     */
    publishedAt: isoTimestampSchema.optional(),
  })
  .strict()

export const articleListQuerySchema = paginationQuerySchema.extend({
  websiteId: uuidSchema,
  locale: localeSchema.default('vi'),
  status: z.enum(['DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED']).optional(),
  categoryId: uuidSchema.optional(),
})

export const categoryCreateSchema = z
  .object({
    websiteId: uuidSchema,
    locale: localeSchema.default('vi'),
    parentId: uuidSchema.optional(),
    slug: slugSchema,
    name: text(120),
    description: z.string().trim().max(500).optional(),
    position: z.number().int().min(0).max(10000).default(0),
  })
  .strict()

export const categoryUpdateSchema = categoryCreateSchema
  .omit({ websiteId: true, locale: true })
  .partial()
  .extend({
    parentId: uuidSchema.nullable().optional(),
    status: generalStatusSchema.optional(),
    /** Landing-page settings; only the `uu-dai` category uses it today (deal.schema.ts). */
    landing: dealLandingSchema.nullable().optional(),
  })
  .strict()

export const tagCreateSchema = z
  .object({ websiteId: uuidSchema, locale: localeSchema.default('vi'), name: text(80), slug: slugSchema.optional() })
  .strict()

export const authorCreateSchema = z
  .object({
    websiteId: uuidSchema.optional(),
    userId: uuidSchema.optional(),
    slug: slugSchema,
    displayName: text(120),
    avatarMediaId: uuidSchema.optional(),
    positionTitle: z.string().trim().max(120).optional(),
    bio: z.string().trim().max(2000).optional(),
    expertise: z.array(text(80)).max(20).default([]),
    sameAs: z.array(z.string().url().startsWith('https://')).max(10).default([]),
  })
  .strict()

export const authorUpdateSchema = authorCreateSchema
  .omit({ websiteId: true })
  .partial()
  .extend({ status: generalStatusSchema.optional() })
  .strict()

export type ArticleCreateInput = z.infer<typeof articleCreateSchema>
export type ArticleUpdateInput = z.infer<typeof articleUpdateSchema>
export type ArticlePublishInput = z.infer<typeof articlePublishSchema>
export type ArticleListQuery = z.infer<typeof articleListQuerySchema>
export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>
export type TagCreateInput = z.infer<typeof tagCreateSchema>
export type AuthorCreateInput = z.infer<typeof authorCreateSchema>
export type AuthorUpdateInput = z.infer<typeof authorUpdateSchema>
