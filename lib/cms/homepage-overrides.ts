import { homepageContentSchema } from '@/lib/cms/schema'
import type { HomepageContent } from '@/types/homepage'

/**
 * Pure merge step between the static homepage seed and whatever the CMS
 * admin has *published* for the HOME page. Kept free of Next.js/Supabase
 * imports so it can be unit-tested directly.
 *
 * Contract (one CMS section = one homepage slice):
 *   - `cms_sections.section_key` names a top-level key of `HomepageContent`
 *     (`hero`, `trustStrip`, `coreServices`, ...). Case, `-` and `_` are
 *     ignored, so `trust-strip` / `trust_strip` / `TRUSTSTRIP` all match.
 *   - The `config` of every block in that section (in `position` order) is
 *     merged into one partial override for the slice.
 *   - The override is deep-merged onto the seed slice: nested objects merge
 *     key by key, arrays and scalar values replace the seed value whole.
 *   - The merged slice is validated with the same Zod schema the seed uses.
 *     An invalid slice is rejected and the seed slice is kept, so a bad
 *     CMS edit can degrade one section to its default copy but never take
 *     the homepage down.
 */

export type CmsSectionInput = {
  sectionKey: string
  blocks: { config: Record<string, unknown> }[]
}

export type HomepageOverrideResult = {
  content: HomepageContent
  applied: (keyof HomepageContent)[]
  rejected: { sectionKey: string; reason: string }[]
}

const UNSAFE_KEYS = new Set(['__proto__', 'prototype', 'constructor'])

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function deepMerge(base: unknown, override: unknown): unknown {
  if (!isPlainObject(base) || !isPlainObject(override)) return override
  const result: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(override)) {
    if (UNSAFE_KEYS.has(key) || value === undefined) continue
    result[key] = key in base ? deepMerge(base[key], value) : value
  }
  return result
}

const normalizeKey = (key: string) => key.replace(/[-_\s]/g, '').toLowerCase()

const sliceSchemas = homepageContentSchema.shape
type SliceKey = keyof typeof sliceSchemas

const sliceKeyByNormalized = new Map<string, SliceKey>(
  (Object.keys(sliceSchemas) as SliceKey[]).map((key) => [normalizeKey(key), key]),
)

export function applyHomepageOverrides(seed: HomepageContent, sections: CmsSectionInput[]): HomepageOverrideResult {
  const content: Record<string, unknown> = { ...seed }
  const applied: SliceKey[] = []
  const rejected: HomepageOverrideResult['rejected'] = []

  for (const section of sections) {
    const sliceKey = sliceKeyByNormalized.get(normalizeKey(section.sectionKey))
    if (!sliceKey) {
      rejected.push({ sectionKey: section.sectionKey, reason: 'Không khớp với section nào của trang chủ' })
      continue
    }

    const override = section.blocks.reduce<unknown>((acc, block) => deepMerge(acc, block.config ?? {}), {})
    const parsed = sliceSchemas[sliceKey].safeParse(deepMerge(content[sliceKey], override))
    if (!parsed.success) {
      rejected.push({
        sectionKey: section.sectionKey,
        reason: parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; '),
      })
      continue
    }

    content[sliceKey] = parsed.data
    if (!applied.includes(sliceKey)) applied.push(sliceKey)
  }

  return { content: content as unknown as HomepageContent, applied, rejected }
}
