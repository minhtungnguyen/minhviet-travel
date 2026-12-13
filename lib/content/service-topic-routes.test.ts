import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SERVICE_TOPIC_KEYS, SERVICE_TOPIC_ROUTES } from '@/lib/content/service-topic-routes'

const root = path.resolve(__dirname, '../..')

describe('service topic routes', () => {
  it('every mapped path has a real page (no card or block pointing to a 404)', () => {
    for (const r of SERVICE_TOPIC_ROUTES) expect(existsSync(path.join(root, 'app', r.path, 'page.tsx')), r.path).toBe(true)
  })
  it('every topic key exists in the seed, and every seeded key has a page', () => {
    const seed = readFileSync(path.join(root, 'database/seeds/0047_content_service_topics.sql'), 'utf8')
    const seeded = [...seed.matchAll(/^\s*\('([a-z0-9-]+)', '[^']+', '[^']*', \d+\)/gm)].map((m) => m[1])
    expect(seeded.sort()).toEqual([...SERVICE_TOPIC_KEYS].sort())
    for (const key of SERVICE_TOPIC_KEYS) expect(SERVICE_TOPIC_ROUTES.some((r) => r.topicKey === key), key).toBe(true)
  })
})
