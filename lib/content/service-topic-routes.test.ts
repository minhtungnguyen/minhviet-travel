import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SERVICE_TOPIC_KEYS, SERVICE_TOPIC_ROUTES, routeForPath } from '@/lib/content/service-topic-routes'
import { serviceTopicBlockContentSchema, serviceTopicBlockContentSeed } from '@/lib/content/service-topic-block-content'
import { CONTENT_CATEGORY_PRESETS } from '@/constants/content'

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
  it('every page with a block has its own CMS section, and the seed is valid', () => {
    expect(() => serviceTopicBlockContentSchema.parse(serviceTopicBlockContentSeed)).not.toThrow()
    for (const r of SERVICE_TOPIC_ROUTES.filter((x) => x.blockKey)) expect(serviceTopicBlockContentSeed[r.blockKey!], r.path).toBeDefined()
  })
  it('Vé vui chơi shows its block and links to its own news category', () => {
    const route = routeForPath('/ve-vui-choi')
    expect(route?.blockKey).toBe('veVuiChoi')
    expect(serviceTopicBlockContentSeed.veVuiChoi.moreHref).toBe('/tin-tuc/ve-vui-choi')
    const slugs = CONTENT_CATEGORY_PRESETS.map((c) => c.slug)
    expect(slugs.indexOf('ve-vui-choi')).toBe(slugs.indexOf('khach-san-du-thuyen') + 1)
  })
})
