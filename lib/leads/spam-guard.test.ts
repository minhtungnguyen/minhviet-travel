import { describe, expect, it } from 'vitest'
import { absurdDates, assessLead, createRateLimiter, gibberishTokens, isAcceptablePhone } from '@/lib/leads/spam-guard'
import { getClientIp } from '@/lib/security/client-ip'

const NOW = new Date('2026-12-09T06:08:00Z')
const base = { honeypot: '', fillMs: 45_000, texts: [] as string[], recentSameEmail: 0, now: NOW }

describe('isAcceptablePhone', () => {
  it.each(['0912 345 678', '0934368132', '+84 912 345 678', '84912345678', '912 345 678', '0225 3 123 456', '+82 10 1234 5678', '0082 10 1234 5678', '097.646.464.0'])(
    'accepts %s',
    (p) => expect(isAcceptablePhone(p)).toBe(true),
  )
  // The 09/12 bot numbers + obvious junk.
  it.each(['6977707939', '9074757983', '5474400688', '4057640977', '4854256664', '097646464', '12345678', 'abc0912345678', '+1 23'])('rejects %s', (p) =>
    expect(isAcceptablePhone(p)).toBe(false),
  )
})

describe('gibberishTokens', () => {
  it('finds the 09/12 bot strings', () => {
    for (const s of ['fLOIIasPemKZMoitROpWj', 'yHUXbeSkitelqnUQDtrNRA', 'jLGurcbEhRTTZRCKKdgpAsxm', 'btetENwBYNTzfINIS', 'FmjyzWsTOBmOyQYHRsbNJ', 'ufaxmQPlwuUkospw', 'gLgWnVikMidxmietS', 'gcIUAFfkBrIsJsOikeL']) {
      expect(gibberishTokens(s)).toEqual([s])
    }
  })
  it('leaves real Vietnamese text, brands and capitals alone', () => {
    const real = [
      'Tôi muốn mua bảo hiểm đi Châu Âu',
      'Ngân sách 1tr /1ng, đoàn 43 khách, chuyên gia Nhật Bản',
      'Vé VinWonders, NovaWorld Phan Thiết, SunWorld Bà Nà',
      'CÔNG TY TNHH SAMSUNG ELECTRONICS VIỆT NAM',
      'Email minhviettravel@gmail.com, website https://minhviettravel.com',
      'Nguyễn Văn Thành',
      'Szemjmk',
    ]
    for (const t of real) expect(gibberishTokens(t)).toEqual([])
  })
})

describe('absurdDates', () => {
  it('flags 1970 and far-future dates only', () => {
    expect(absurdDates('Ngày giờ đi: 31/05/1970 lúc 12:30', NOW)).toEqual(['31/05/1970'])
    expect(absurdDates('ngày 2099-01-01', NOW)).toEqual(['2099-01-01'])
    expect(absurdDates('Đi 20/12/2026, về 25/12/2026; năm ngoái đi 12/10/2025', NOW)).toEqual([])
  })
})

describe('assessLead', () => {
  it('passes a normal request', () => {
    expect(assessLead({ ...base, texts: ['Nguyễn Văn A', 'Đoàn 40 khách đi Hạ Long 2 ngày'] })).toEqual({ spam: false })
  })
  it('passes when the page did not send a fill time or the email count is unknown', () => {
    expect(assessLead({ ...base, fillMs: null, recentSameEmail: null })).toEqual({ spam: false })
  })
  it('catches a filled honeypot', () => {
    expect(assessLead({ ...base, honeypot: 'http://x.y' }).spam).toBe(true)
  })
  it('catches a send 1 second after the form appeared', () => {
    const v = assessLead({ ...base, fillMs: 950 })
    expect(v.spam && v.reasons[0]).toContain('Gửi quá nhanh (0.9 giây')
  })
  it('catches the same email sending again and again', () => {
    expect(assessLead({ ...base, recentSameEmail: 2 }).spam).toBe(false)
    expect(assessLead({ ...base, recentSameEmail: 3 }).spam).toBe(true)
  })
  it('catches the 09/12 car-rental bot text even with a normal fill time', () => {
    const v = assessLead({
      ...base,
      texts: ['Szemjmk', 'Hình thức: Bao xe | Điểm đón: fLOIIasPemKZMoitROpWj | Điểm đến: lecnbMZsDKeCONeOeBoz | Ngày giờ đi: 31/05/1970 lúc 12:30'],
    })
    expect(v.spam).toBe(true)
  })
  it('one odd word alone is not enough', () => {
    expect(assessLead({ ...base, texts: ['Mã đoàn: ABCxyzDEF'] }).spam).toBe(false)
  })
})

describe('createRateLimiter', () => {
  it('allows 5 sends in 10 minutes per IP, then blocks until the window passes', () => {
    const limiter = createRateLimiter()
    const t0 = 1_000_000
    for (let i = 0; i < 5; i++) expect(limiter.allow('1.2.3.4', t0 + i * 1000)).toBe(true)
    expect(limiter.allow('1.2.3.4', t0 + 6000)).toBe(false)
    expect(limiter.allow('5.6.7.8', t0 + 6000)).toBe(true)
    expect(limiter.allow('1.2.3.4', t0 + 10 * 60_000 + 1000)).toBe(true)
  })
  it('caps a day at 30 per IP', () => {
    const limiter = createRateLimiter()
    let allowed = 0
    for (let i = 0; i < 40; i++) if (limiter.allow('9.9.9.9', i * 11 * 60_000 / 5)) allowed++
    expect(allowed).toBe(30)
  })
})

describe('getClientIp', () => {
  const h = (map: Record<string, string>) => ({ get: (k: string) => map[k] ?? null })
  it('prefers X-Real-IP set by Nginx', () => {
    expect(getClientIp(h({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '1.1.1.1, 203.0.113.7' }))).toBe('203.0.113.7')
  })
  it('takes the proxy-added (last) X-Forwarded-For entry, not the spoofable first', () => {
    expect(getClientIp(h({ 'x-forwarded-for': '1.1.1.1, 203.0.113.7' }))).toBe('203.0.113.7')
  })
  it('returns null without headers', () => {
    expect(getClientIp(h({}))).toBeNull()
  })
})
