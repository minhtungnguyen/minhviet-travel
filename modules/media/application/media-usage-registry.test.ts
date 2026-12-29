import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { MEDIA_USAGE_COLUMNS } from './media-usage'

vi.mock('server-only', () => ({}))

const DIR = join(process.cwd(), 'database/migrations')
/** Names a photo / file column has had so far. Captions (`image_alt`) hold text, not a photo. */
const PHOTO_COLUMN = /^(?!.*_alt$)[a-z_]*(image|photo|gallery|logo|cover|avatar|media_id|media_asset_id|passport_sample|download_forms)[a-z_]*$/

/** `table.column` of every photo column the migrations create. */
function photoColumns(): string[] {
  const found = new Set<string>()
  for (const file of readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()) {
    let table = ''
    for (const raw of readFileSync(join(DIR, file), 'utf8').split('\n')) {
      const line = raw.replace(/--.*/, '').trim()
      const opened = /^(?:create|alter) table (?:if (?:not )?exists )?(?:only )?(?:public\.)?([a-z_]+)/i.exec(line)
      if (opened) table = opened[1]
      const column = /(?:^|add column (?:if not exists )?)([a-z_]+) +(?:text|uuid|jsonb)\b/i.exec(line)
      if (table && column && PHOTO_COLUMN.test(column[1])) found.add(`${table}.${column[1]}`)
      if (line.endsWith(';')) table = ''
    }
  }
  return [...found]
}

describe('photo columns of the database', () => {
  it('are all read by the "where is this photo used?" check', () => {
    const columns = photoColumns()
    expect(columns).toContain('partners.logo_url')
    expect(columns.length).toBeGreaterThan(15)
    // Missing here? Read the new table in loadMediaUsageSources, then add it to MEDIA_USAGE_COLUMNS.
    expect(columns.filter((c) => !(MEDIA_USAGE_COLUMNS as readonly string[]).includes(c))).toEqual([])
  })
})
