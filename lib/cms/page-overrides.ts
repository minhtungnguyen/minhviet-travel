import type { z } from 'zod'

/**
 * Pure merge step between a page's code seed and what the CMS has
 * *published* for that page. Free of Next.js/Supabase imports so it can be
 * unit-tested directly. Shared by every editable page (homepage, Visa,
 * Bảo hiểm, ...): see lib/cms/page-registry.ts.
 *
 * Contract (one CMS section = one top-level key of the page content):
 *   - `cms_sections.section_key` names a top-level key of the page schema
 *     (`hero`, `trustStrip`, ...). Case, `-` and `_` are ignored.
 *   - The `config` of every block in that section (in `position` order) is
 *     merged into one partial override for that key.
 *   - The override is deep-merged onto the seed value: nested objects merge
 *     key by key, arrays and scalar values replace the seed value whole.
 *   - The merged value is validated with the page's own Zod schema for that
 *     key. An invalid value is rejected and the seed is kept, so a bad CMS
 *     edit can degrade one section to its default copy but never take the
 *     page down.
 */

export type CmsSectionInput = {
  sectionKey: string
  blocks: { config: Record<string, unknown> }[]
}

export type ContentOverrideResult<T> = {
  content: T
  applied: string[]
  rejected: { sectionKey: string; reason: string }[]
}

const UNSAFE_KEYS = new Set(['__proto__', 'prototype', 'constructor'])

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function deepMerge(base: unknown, override: unknown): unknown {
  if (!isPlainObject(base) || !isPlainObject(override)) return override
  const result: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(override)) {
    if (UNSAFE_KEYS.has(key) || value === undefined) continue
    result[key] = key in base ? deepMerge(base[key], value) : value
  }
  return result
}

export const normalizeSectionKey = (key: string) => key.replace(/[-_\s]/g, '').toLowerCase()

export function applyContentOverrides<S extends z.ZodObject>(
  schema: S,
  seed: z.infer<S>,
  sections: CmsSectionInput[],
  pageLabel = 'trang',
): ContentOverrideResult<z.infer<S>> {
  const shape = schema.shape as Record<string, z.ZodType>
  const keyByNormalized = new Map(Object.keys(shape).map((key) => [normalizeSectionKey(key), key]))
  const content: Record<string, unknown> = { ...(seed as Record<string, unknown>) }
  const applied: string[] = []
  const rejected: ContentOverrideResult<z.infer<S>>['rejected'] = []

  for (const section of sections) {
    const key = keyByNormalized.get(normalizeSectionKey(section.sectionKey))
    if (!key) {
      rejected.push({ sectionKey: section.sectionKey, reason: `Không khớp với section nào của ${pageLabel}` })
      continue
    }

    const override = section.blocks.reduce<unknown>((acc, block) => deepMerge(acc, block.config ?? {}), {})
    const parsed = shape[key].safeParse(deepMerge(content[key], override))
    if (!parsed.success) {
      rejected.push({
        sectionKey: section.sectionKey,
        reason: parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; '),
      })
      continue
    }

    content[key] = parsed.data
    if (!applied.includes(key)) applied.push(key)
  }

  return { content: content as z.infer<S>, applied, rejected }
}
