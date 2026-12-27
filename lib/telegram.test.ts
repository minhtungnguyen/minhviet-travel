import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildLeadTelegramMessage, getTelegramConfig, sendTelegramMessage } from '@/lib/telegram'

const lead = {
  intent: 'individual' as const,
  fullName: 'Nguyễn Văn <A>',
  email: 'a@example.com',
  phone: '0912 345 678',
  serviceInterest: 'Tour đoàn',
  message: 'Cho mình hỏi lịch khởi hành tháng sau từ Hải Phòng',
  source: 'homepage',
  submittedAt: '2026-11-29T07:00:00.000Z',
  pageTitle: 'Tour Trương Gia Giới 5N4Đ',
  pageUrl: 'https://www.minhviettravel.com/tour/truong-gia-gioi',
  attribution: {
    first: { channel: 'facebook' as const, at: '2026-11-20T00:00:00Z' },
    last: { channel: 'tiktok' as const, campaign: 'tet-2027', at: '2026-11-29T06:59:00Z' },
  },
}

describe('buildLeadTelegramMessage', () => {
  it('follows the agreed format and escapes HTML', () => {
    const text = buildLeadTelegramMessage(lead)
    expect(text.split('\n')[0]).toBe('🔥 <b>[YÊU CẦU MỚI - TỪ TIKTOK]</b>')
    expect(text).toContain('👤 Khách hàng: <b>Nguyễn Văn &lt;A&gt;</b> - 📞 <code>0912 345 678</code>')
    expect(text).toContain('📌 Tại trang: Tour Trương Gia Giới 5N4Đ')
    expect(text).toContain('🔗 Link: https://www.minhviettravel.com/tour/truong-gia-gioi')
    expect(text).toContain('lần đầu: Facebook · lần này: TikTok · chiến dịch: tet-2027')
    expect(text).not.toContain('<A>')
  })

  it('prints the tour code and the picked date of a group tour', () => {
    const aiContext = 'Tour: Quý Châu 4N3Đ (MV_THS_TQ_001) | Ngày khởi hành: 09/02/2027'
    expect(buildLeadTelegramMessage({ ...lead, serviceType: 'GROUP_TOUR', aiContext })).toContain(`🎫 Khách chọn: ${aiContext}`)
    expect(buildLeadTelegramMessage(lead)).not.toContain('Khách chọn')
  })

  it('prints the hotel stay on one line', () => {
    const text = buildLeadTelegramMessage({ ...lead, stayCheckIn: '2027-01-12', stayCheckOut: '2027-01-14', stayRooms: '2', stayAdults: '4' })
    expect(text).toContain('🏨 Lưu trú: nhận 12/01/2027 · trả 14/01/2027 (2 đêm) · 2 phòng · 4 người lớn')
    expect(buildLeadTelegramMessage(lead)).not.toContain('Lưu trú')
  })

  it('prints the picked label and the group details', () => {
    const text = buildLeadTelegramMessage({
      ...lead,
      intent: 'corporate' as const,
      serviceInterest: 'group-tours',
      serviceInterestLabel: 'Tour đoàn doanh nghiệp',
      groupSize: '120 khách',
      guestType: 'Chuyên gia, khách Hàn Quốc',
      extraInterests: 'Golf, Hoạt động buổi tối',
    })
    expect(text).toContain('🧭 Nhu cầu: Tour đoàn doanh nghiệp')
    expect(text).not.toContain('group-tours')
    expect(text).toContain('👥 Đoàn: 120 khách · Chuyên gia, khách Hàn Quốc')
    expect(text).toContain('➕ Tư vấn thêm: Golf, Hoạt động buổi tối')
  })

  it('says WEBSITE when the source is unknown', () => {
    const text = buildLeadTelegramMessage({ ...lead, attribution: undefined, pageTitle: undefined })
    expect(text.split('\n')[0]).toBe('🔥 <b>[YÊU CẦU MỚI - TỪ WEBSITE]</b>')
    expect(text).toContain('📌 Tại trang: Trang chủ')
  })
})

describe('telegram config and send', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('needs both env vars', () => {
    expect(getTelegramConfig({ TELEGRAM_BOT_TOKEN: 'x' })).toBeNull()
    expect(getTelegramConfig({ TELEGRAM_BOT_TOKEN: 'x', TELEGRAM_CHAT_ID: '-100' })).toEqual({ botToken: 'x', chatId: '-100' })
  })

  it('throws on a non-2xx answer without leaking the token', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ description: 'chat not found' }), { status: 400 })))
    await expect(sendTelegramMessage({ botToken: 'SECRET', chatId: '-1' }, 'hi')).rejects.toThrow(/400: chat not found/)
    await expect(sendTelegramMessage({ botToken: 'SECRET', chatId: '-1' }, 'hi')).rejects.not.toThrow(/SECRET/)
  })

  it('posts HTML to sendMessage', async () => {
    const fetchMock = vi.fn(async () => new Response('{"ok":true}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await sendTelegramMessage({ botToken: 'T', chatId: '-1' }, '<b>x</b>')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.telegram.org/botT/sendMessage')
    expect(JSON.parse(init.body as string)).toMatchObject({ chat_id: '-1', parse_mode: 'HTML', text: '<b>x</b>' })
  })
})

describe('getOpsTelegramConfig', () => {
  it('uses the ops group when set', async () => {
    const { getOpsTelegramConfig } = await import('@/lib/telegram')
    expect(getOpsTelegramConfig({ TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '-1', TELEGRAM_OPS_CHAT_ID: ' -2 ' })).toEqual({ botToken: 't', chatId: '-2' })
  })
  it('falls back to the lead group so nothing is lost', async () => {
    const { getOpsTelegramConfig } = await import('@/lib/telegram')
    expect(getOpsTelegramConfig({ TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '-1', TELEGRAM_OPS_CHAT_ID: '' })).toEqual({ botToken: 't', chatId: '-1' })
    expect(getOpsTelegramConfig({ TELEGRAM_CHAT_ID: '-1', TELEGRAM_OPS_CHAT_ID: '-2' })).toBeNull()
  })
})
