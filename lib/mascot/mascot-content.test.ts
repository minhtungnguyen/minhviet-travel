import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fillHotline, mascotContentSchema, mascotContentSeed, telDigits } from '@/lib/mascot/mascot-content'
import { CMS_PAGES } from '@/lib/cms/page-registry'

describe('mascot Phượng content', () => {
  it('seed passes its own schema and is registered as a CMS page', () => {
    expect(mascotContentSchema.safeParse(mascotContentSeed).success).toBe(true)
    expect(CMS_PAGES['tro-ly-phuong'].key).toBe('tro-ly-phuong')
  })

  it('every seed image exists in public/', () => {
    const c = mascotContentSeed
    for (const src of [c.button.image.src, c.panel.image.src, c.notFound.image.src, c.emptyList.image.src, c.formSuccess.image.src]) {
      expect(existsSync(join(process.cwd(), 'public', src)), src).toBe(true)
    }
  })

  it('uses the owner-given links and greeting', () => {
    expect(mascotContentSeed.panel.zaloHref).toBe('https://zalo.me/0934368132')
    expect(mascotContentSeed.panel.messengerHref).toBe('https://m.me/dulichminhviet')
    expect(fillHotline(mascotContentSeed.panel.message, '0934 368 132')).toBe(
      'Chào anh/chị, Phượng đây! Cần tư vấn tour hay vé, anh/chị nhắn Zalo hoặc gọi 0934 368 132 để được hỗ trợ ngay.',
    )
  })

  it('telDigits keeps a dialable number or gives null', () => {
    expect(telDigits('0934 368 132')).toBe('0934368132')
    expect(telDigits('+84 934 368 132')).toBe('+84934368132')
    expect(telDigits('')).toBeNull()
    expect(telDigits('abc')).toBeNull()
  })
})

describe('mascot spots', () => {
  it('every spot image exists in public/', () => {
    for (const [key, place] of Object.entries(mascotContentSeed.spots)) {
      expect(existsSync(join(process.cwd(), 'public', place.image.src)), key).toBe(true)
    }
  })
})
