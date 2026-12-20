import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { loadDefaultOgImage, OG_SIZE } from '@/lib/seo/default-og-image'
import sharp from 'sharp'

describe('loadDefaultOgImage', () => {
  it('returns null for empty, traversal, foreign hosts and protocol-relative links', async () => {
    expect(await loadDefaultOgImage('')).toBeNull()
    expect(await loadDefaultOgImage('/../package.json')).toBeNull()
    expect(await loadDefaultOgImage('/images/../../package.json')).toBeNull()
    expect(await loadDefaultOgImage('https://evil.example.com/a.jpg')).toBeNull()
    expect(await loadDefaultOgImage('//evil.example.com/a.jpg')).toBeNull()
    expect(await loadDefaultOgImage('/khong-co-file.jpg')).toBeNull()
  })
  it('crops a /public image to 1200x630 JPEG', async () => {
    const buf = await loadDefaultOgImage('/images/hero/ha-long-bay.jpg')
    expect(buf).not.toBeNull()
    const meta = await sharp(buf!).metadata()
    expect([meta.width, meta.height, meta.format]).toEqual([OG_SIZE.width, OG_SIZE.height, 'jpeg'])
  })
})
