import { z } from 'zod'
import { comboCatalogSeed } from '@/lib/showroom/combo-catalog'
import { ticketCatalogSeed } from '@/lib/showroom/ticket-catalog'
import { showroomPageContent, type ShowroomPageContent } from '@/lib/showroom/page-content'
import { showroomCatalogSchema, showroomImageSchema, type ShowroomCatalog, type ShowroomKind } from '@/lib/showroom/schema'

/**
 * Everything on /combo and /ve-vui-choi that staff edit in
 * Admin → Nội dung trang: page text (SEO, hero, benefits, steps, Q&A) and
 * the catalog itself (destinations and every combo / park with its photos,
 * logo, colors and booking path).
 *
 * Storage follows the shared page-editor contract (lib/cms/page-registry.ts
 * on the CMS editor branch): one `cms_pages` row per tab (slug `combo` or
 * `ve-vui-choi`), one section per top-level key below, one block whose
 * `config` is that key's whole value. Only keys that differ from the code
 * seed are stored, so the seed stays the fallback.
 */

const textItem = z.object({ title: z.string().min(1), text: z.string().min(1) })

export const showroomCmsSchema = z.object({
  seo: z.object({ title: z.string().min(1), description: z.string().min(1), ogImage: z.string().min(1) }),
  hero: z.object({
    pill: z.string().min(1),
    titleLead: z.string().min(1),
    titleAccent: z.string().min(1),
    description: z.string().min(1),
    image: showroomImageSchema,
    sideImage: showroomImageSchema,
    chipLabel: z.string().min(1),
  }),
  listing: z.object({ eyebrow: z.string().min(1), title: z.string().min(1), description: z.string().min(1) }),
  benefits: z.array(textItem),
  steps: z.array(textItem),
  faqGroups: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      items: z.array(z.object({ id: z.string().min(1), question: z.string().min(1), answer: z.string().min(1) })),
    }),
  ),
  destinations: showroomCatalogSchema.shape.destinations,
  products: showroomCatalogSchema.shape.products,
})

export type ShowroomCmsContent = z.infer<typeof showroomCmsSchema>

const catalogSeeds: Record<ShowroomKind, unknown> = { combo: comboCatalogSeed, 've-vui-choi': ticketCatalogSeed }

export function showroomCmsSeed(kind: ShowroomKind): ShowroomCmsContent {
  const page = showroomPageContent[kind]
  const catalog = showroomCatalogSchema.parse(catalogSeeds[kind])
  return showroomCmsSchema.parse({
    seo: page.seo,
    hero: page.hero,
    listing: page.listing,
    benefits: page.benefits,
    steps: page.steps,
    faqGroups: page.faqGroups,
    ...catalog,
  })
}

export type ShowroomCmsSection = { sectionKey: string; blocks: { config: unknown }[] }
export type ShowroomRejection = { sectionKey: string; reason: string }

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const UNSAFE_KEYS = new Set(['__proto__', 'prototype', 'constructor'])

function deepMerge(base: unknown, override: unknown): unknown {
  if (!isPlainObject(base) || !isPlainObject(override)) return override
  const result: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(override)) {
    if (UNSAFE_KEYS.has(key) || value === undefined) continue
    result[key] = key in base ? deepMerge(base[key], value) : value
  }
  return result
}

const normalize = (key: string) => key.replace(/[-_\s]/g, '').toLowerCase()

/**
 * Seed + published sections. Each key is validated on its own: an invalid
 * section keeps the seed for that key only, so a bad edit never blanks the
 * page. Products whose destination no longer exists are dropped.
 */
export function applyShowroomCms(seed: ShowroomCmsContent, sections: ShowroomCmsSection[]) {
  const shape = showroomCmsSchema.shape as Record<string, z.ZodType>
  const keyByNormalized = new Map(Object.keys(shape).map((k) => [normalize(k), k]))
  const content: Record<string, unknown> = { ...seed }
  const rejected: ShowroomRejection[] = []

  for (const section of sections) {
    const key = keyByNormalized.get(normalize(section.sectionKey))
    if (!key) {
      rejected.push({ sectionKey: section.sectionKey, reason: 'không khớp mục nào của trang' })
      continue
    }
    const override = section.blocks.reduce<unknown>((acc, b) => deepMerge(acc, b.config ?? {}), {})
    const parsed = shape[key].safeParse(deepMerge(content[key], override))
    if (!parsed.success) {
      rejected.push({ sectionKey: section.sectionKey, reason: parsed.error.issues.map((i) => `${i.path.join('.') || '(gốc)'}: ${i.message}`).join('; ') })
      continue
    }
    content[key] = parsed.data
  }

  const result = content as ShowroomCmsContent
  const destinationSlugs = new Set(result.destinations.map((d) => d.slug))
  const products = result.products.filter((p) => {
    if (destinationSlugs.has(p.destinationSlug)) return true
    rejected.push({ sectionKey: 'products', reason: `${p.slug}: điểm đến "${p.destinationSlug}" không tồn tại` })
    return false
  })
  return { content: { ...result, products }, rejected }
}

/** Splits edited content back into what the page components read. */
export function toShowroomView(kind: ShowroomKind, content: ShowroomCmsContent): { page: ShowroomPageContent; catalog: ShowroomCatalog } {
  const { destinations, products, ...text } = content
  return { page: { ...showroomPageContent[kind], ...text }, catalog: { destinations, products } }
}
