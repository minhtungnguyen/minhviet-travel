import { describe, expect, it } from 'vitest'
import { messengerShareUrl, shareUrl, toBase64, zaloShareUrl } from './share-targets'

const page = { url: 'https://minhviettravel.vn/tin-tuc/smart-hai-phong', title: 'Hải Phòng đẹp & rẻ', text: 'Tóm tắt' }

describe('share targets', () => {
  it('Zalo link carries the page URL as base64 JSON', () => {
    const link = new URL(zaloShareUrl(page.url))
    expect(link.origin).toBe('https://button-share.zalo.me')
    expect(link.pathname).toBe('/share_external')
    const payload = JSON.parse(Buffer.from(link.searchParams.get('d')!, 'base64').toString('utf8'))
    expect(payload).toEqual({ url: page.url })
  })

  it('base64 is UTF-8 safe', () => {
    expect(Buffer.from(toBase64('Hải Phòng'), 'base64').toString('utf8')).toBe('Hải Phòng')
  })

  it('every network gets the encoded page URL', () => {
    for (const id of ['zalo', 'facebook', 'telegram', 'whatsapp', 'x', 'linkedin', 'email'] as const) {
      const link = shareUrl(id, page)
      if (id === 'zalo') continue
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
