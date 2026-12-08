import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ALL_PARAM_KEYS, GA4_EVENTS } from '@/lib/analytics/events'
import { buildGtmContainer, gtmEventRegex } from '@/lib/analytics/gtm-container'

describe('GTM import file', () => {
  it('is up to date (run npx tsx scripts/analytics/build-gtm-container.ts)', () => {
    const file = JSON.parse(readFileSync('docs/analytics/gtm-mv-events.json', 'utf8'))
    expect(file).toEqual(buildGtmContainer())
  })
  it('trigger matches every event and nothing else', () => {
    const re = new RegExp(gtmEventRegex())
    for (const e of GA4_EVENTS) expect(re.test(e)).toBe(true)
    for (const e of ['page_view', 'gtm.js', 'generate_lead_x']) expect(re.test(e)).toBe(false)
  })
  it('has one variable per parameter and never a contact field', () => {
    const names = buildGtmContainer().containerVersion.variable.map((v) => v.name)
    expect(names).toHaveLength(ALL_PARAM_KEYS.length)
    expect(ALL_PARAM_KEYS.some((k) => /email|phone|name$/.test(k) && k !== 'item_name')).toBe(false)
  })
})
