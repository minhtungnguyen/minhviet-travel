import { homepageContentSchema } from '@/lib/cms/schema'
import { applyContentOverrides, type CmsSectionInput } from '@/lib/cms/page-overrides'
import type { HomepageContent } from '@/types/homepage'

/**
 * Homepage flavour of the shared CMS merge (lib/cms/page-overrides.ts):
 * one CMS section = one top-level key of `HomepageContent`, deep-merged
 * onto the seed and validated per key; invalid sections keep the seed.
 */

export type { CmsSectionInput }

export type HomepageOverrideResult = {
  content: HomepageContent
  applied: (keyof HomepageContent)[]
  rejected: { sectionKey: string; reason: string }[]
}

export function applyHomepageOverrides(seed: HomepageContent, sections: CmsSectionInput[]): HomepageOverrideResult {
  const result = applyContentOverrides(homepageContentSchema, seed, sections, 'trang chủ')
  return {
    content: result.content as HomepageContent,
    applied: result.applied as (keyof HomepageContent)[],
    rejected: result.rejected,
  }
}
