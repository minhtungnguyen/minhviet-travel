import type { z } from 'zod'

/**
 * What the page editor stores: only the top-level sections whose value
 * differs from the code seed. Unchanged sections are not stored, so a
 * later wording fix in the seed still reaches the site for every section
 * nobody has edited (like a sticky note on a printed menu: only the
 * dishes you changed get a note).
 */

export type DraftSectionInput = {
  sectionKey: string
  position: number
  blocks: { blockDefinitionKey: 'CUSTOM'; position: number; config: Record<string, unknown> }[]
}

/** Stable JSON (sorted keys) so key order never counts as a change. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

export type BuildDraftResult =
  | { ok: true; sections: DraftSectionInput[]; changedKeys: string[] }
  | { ok: false; errors: { path: string; message: string }[] }

/**
 * Validates the edited content with the page schema and returns the
 * sections to store. Read-only keys are always taken from the seed, so a
 * tampered form cannot change rates or other locked data.
 */
export function buildDraftSections<S extends z.ZodObject>(
  schema: S,
  seed: z.infer<S>,
  edited: unknown,
  readOnlyKeys: string[] = [],
): BuildDraftResult {
  const seedRecord = seed as Record<string, unknown>
  const editedRecord = (edited && typeof edited === 'object' ? edited : {}) as Record<string, unknown>
  const candidate: Record<string, unknown> = { ...seedRecord }
  for (const key of Object.keys(schema.shape)) {
    if (readOnlyKeys.includes(key)) continue
    if (key in editedRecord) candidate[key] = editedRecord[key]
  }

  const parsed = schema.safeParse(candidate)
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    }
  }

  const data = parsed.data as Record<string, unknown>
  const sections: DraftSectionInput[] = []
  const changedKeys: string[] = []
  Object.keys(schema.shape).forEach((key) => {
    if (readOnlyKeys.includes(key)) return
    if (stableStringify(data[key]) === stableStringify(seedRecord[key])) return
    changedKeys.push(key)
    sections.push({
      sectionKey: key,
      position: sections.length,
      blocks: [{ blockDefinitionKey: 'CUSTOM', position: 0, config: data[key] as Record<string, unknown> }],
    })
  })
  return { ok: true, sections, changedKeys }
}
