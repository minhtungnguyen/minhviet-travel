import { describe, expect, it } from 'vitest'
import { ZALO_WEB_URL, messengerShareUrl, shareUrl, zaloShareMode } from './share-targets'

const page = { url: 'https://minhviettravel.vn/tin-tuc/smart-hai-phong', title: 'Hải Phòng đẹp & rẻ', text: 'Tóm tắt' }

describe('share targets', () => {
  it('Zalo never links to the dead button-share.zalo.me host', () => {
    expect(zaloShareMode({ phone: true, canNativeShare: true })).toBe('native')
    expect(zaloShareMode({ phone: true, canNativeShare: false })).toBe('guide')
    expect(zaloShareMode({ phone: false, canNativeShare: true })).toBe('guide')
    expect(zaloShareMode({ phone: false, canNativeShare: false })).toBe('guide')
    expect(new URL(ZALO_WEB_URL).host).toBe('chat.zalo.me')
  })

  it('every network gets the encoded page URL', () => {
    for (const id of ['facebook', 'telegram', 'whatsapp', 'x', 'linkedin', 'email'] as const) {
      const link = shareUrl(id, page)
      expect(decodeURIComponent(link)).toContain(page.url)
      expect(link).not.toContain(' ')
    }
    expect(shareUrl('x', page)).toContain('text=H%E1%BA%A3i%20Ph%C3%B2ng%20%C4%91%E1%BA%B9p%20%26%20r%E1%BA%BB')
    expect(shareUrl('email', page)).toMatch(/^mailto:\?subject=/)
  })

  it('Messenger: app link on phones, send dialog with an App ID, messenger.com otherwise', () => {
    expect(messengerShareUrl(page.url, { mobile: true })).toMatch(/^fb-messenger:\/\/share\/\?link=https%3A/)
    expect(messengerShareUrl(page.url, { mobile: false, appId: '123' })).toContain('dialog/send?app_id=123')
    expect(messengerShareUrl(page.url, { mobile: false })).toBe('https://www.messenger.com/')
  })
})
