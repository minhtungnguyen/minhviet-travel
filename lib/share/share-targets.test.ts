import { describe, expect, it } from 'vitest'
import { SHARE_SUMMARY_MAX, ZALO_WEB_URL, messengerShareUrl, shareMessage, shareSheetText, shareSummary, shareUrl, zaloShareMode } from './share-targets'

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

  it('share text = title + short summary + link, ready to post', () => {
    expect(shareMessage(page)).toBe('Hải Phòng đẹp & rẻ\nTóm tắt\nhttps://minhviettravel.vn/tin-tuc/smart-hai-phong')
    expect(shareSheetText(page)).toBe('Hải Phòng đẹp & rẻ\nTóm tắt')
    expect(shareMessage({ ...page, text: undefined })).toBe('Hải Phòng đẹp & rẻ\nhttps://minhviettravel.vn/tin-tuc/smart-hai-phong')
    // A summary that only repeats the title is dropped.
    expect(shareMessage({ ...page, text: '  hải phòng ĐẸP & rẻ ' })).toBe('Hải Phòng đẹp & rẻ\nhttps://minhviettravel.vn/tin-tuc/smart-hai-phong')
    expect(decodeURIComponent(shareUrl('whatsapp', page))).toContain('Tóm tắt\nhttps://')
    expect(decodeURIComponent(shareUrl('telegram', page))).toContain('text=Hải Phòng đẹp & rẻ\nTóm tắt')
  })

  it('long summaries are cut at a sentence, else at a word', () => {
    const sentences = 'Câu đầu tiên giới thiệu chương trình tour ghép đi Hàn Quốc mùa đông cho khách lẻ. ' + 'Câu thứ hai rất dài '.repeat(12)
    const cut = shareSummary(sentences)
    expect(cut).toBe('Câu đầu tiên giới thiệu chương trình tour ghép đi Hàn Quốc mùa đông cho khách lẻ.')
    const words = 'từ '.repeat(100)
    const w = shareSummary(words)
    expect(w.length).toBeLessThanOrEqual(SHARE_SUMMARY_MAX + 1)
    expect(w.endsWith('từ…')).toBe(true)
    expect(shareSummary('  nhiều   khoảng\n trắng ')).toBe('nhiều khoảng trắng')
  })
})
