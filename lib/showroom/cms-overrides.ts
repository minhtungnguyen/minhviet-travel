import { z } from 'zod'
import {
  showroomDestinationSchema,
  showroomProductSchema,
  type ShowroomCatalog,
} from '@/lib/showroom/schema'

/**
 * How CMS content is layered on top of the code seed.
 *
 * A published CMS page (slug `combo` or `ve-vui-choi`) may have two
 * sections:
 *   - `products`: each block's `config` is one full product object
 *     (same shape as the seed). Same slug as a seed product → replaces it;
 *     a new slug → adds a product.
 *   - `destinations`: same rule for destination groups.
 * A block whose config is `{ "slug": "...", "remove": true }` hides that
 * slug. A block that fails validation is skipped (reported in `rejected`),
 * so one typo in the CMS never takes the page down.
 */

export type ShowroomCmsSection = {
  sectionKey: string
  blocks: { config: Record<string, unknown> }[]
}

const removeSchema = z.object({ slug: z.string().min(1), remove: z.literal(true) })

export type ShowroomRejection = { sectionKey: string; position: number; reason: string }

function mergeBySlug<T extends { slug: string }>(
  base: T[],
  blocks: { config: Record<string, unknown> }[],
  parse: (config: unknown) => { success: true; data: T } | { success: false; error: z.ZodError },
  sectionKey: string,
  rejected: ShowroomRejection[],
): T[] {
  const bySlug = new Map(base.map((item) => [item.slug, item]))
  blocks.forEach((block, position) => {
    const removal = removeSchema.safeParse(block.config)
    if (removal.success) {
      bySlug.delete(removal.data.slug)
      return
    }
    const parsed = parse(block.config)
    if (!parsed.success) {
      rejected.push({ sectionKey, position, reason: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') })
      return
    }
    bySlug.set(parsed.data.slug, parsed.data)
  })
  return [...bySlug.values()]
}

export function applyShowroomOverrides(seed: ShowroomCatalog, sections: ShowroomCmsSection[]) {
  const rejected: ShowroomRejection[] = []
  let { destinations, products } = seed

  for (const section of sections) {
    if (section.sectionKey === 'destinations') {
      destinations = mergeBySlug(destinations, section.blocks, (c) => showroomDestinationSchema.safeParse(c), 'destinations', rejected)
    } else if (section.sectionKey === 'products') {
      products = mergeBySlug(products, section.blocks, (c) => showroomProductSchema.safeParse(c), 'products', rejected)
    }
  }

  // A product pointing at a destination that does not exist would render
  // in no group; drop it and say why.
  const destinationSlugs = new Set(destinations.map((d) => d.slug))
  products = products.filter((product) => {
    if (destinationSlugs.has(product.destinationSlug)) return true
    rejected.push({ sectionKey: 'products', position: -1, reason: `${product.slug}: điểm đến "${product.destinationSlug}" không tồn tại` })
    return false
  })

  return { catalog: { destinations, products }, rejected }
}
