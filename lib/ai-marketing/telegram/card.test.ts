import { describe, expect, it } from 'vitest'
import { callbackData, cardKeyboard, draftMessages, editPrompt, jobIdOfPrompt, linkSeal, makeStartCode, nextEightAm, packMessages, parseCallback, quietHours, readStartCode, versionOf, LINK_TTL_MS } from '@/lib/ai-marketing/telegram/card'

const ID = '0b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
const TOKEN = 'test-token'
const article = { title: 'Tin', excerpt: 'Tóm tắt', body: [{ type: 'paragraph', text: 'Nội dung' }], coverImagePath: null, featuredMediaId: null }

describe('Telegram approval card', () => {
  it('start code: valid once signed, refused when expired, altered or signed by another bot', () => {
    const now = Date.UTC(2026, 11, 22)
    const code = makeStartCode(TOKEN, ID, now)
    expect(code).toMatch(/^[A-Za-z0-9_-]{48}$/)
    expect(readStartCode(TOKEN, code, now)).toBe(ID)
    expect(readStartCode(TOKEN, code, now + LINK_TTL_MS + 2000)).toBeNull()
    expect(readStartCode('other', code, now)).toBeNull()
    expect(readStartCode(TOKEN, (code[0] === 'A' ? 'B' : 'A') + code.slice(1), now)).toBeNull()
  })

  it('link seal belongs to one user and one Telegram account', () => {
    expect(linkSeal(TOKEN, ID, 1)).not.toBe(linkSeal(TOKEN, ID, 2))
    expect(linkSeal(TOKEN, ID, 1)).not.toBe(linkSeal(TOKEN, ID.replace('0b', '1b'), 1))
  })

  it('buttons fit 64 bytes and parse back; blocked drafts have no publish button', () => {
    const v = versionOf(article)
    const data = callbackData('schedule', ID, v)
    expect(Buffer.byteLength(data)).toBeLessThanOrEqual(64)
    expect(parseCallback(data)).toEqual({ action: 'schedule', jobId: ID, version: v })
    expect(parseCallback('am:x:' + ID)).toBeNull()
    const texts = (blocked: boolean) => JSON.stringify(cardKeyboard(ID, v, 'https://x', blocked))
    expect(texts(false)).toContain('Đăng ngay')
    expect(texts(true)).not.toContain('Đăng ngay')
    expect(texts(true)).not.toContain('Hẹn 08:00')
  })

  it('version follows the text, not the key order of the stored JSON', () => {
    expect(versionOf({ ...article, body: [{ text: 'Nội dung', type: 'paragraph' }] })).toBe(versionOf(article))
    expect(versionOf({ ...article, body: [{ type: 'paragraph', text: 'Khác' }] })).not.toBe(versionOf(article))
  })

  it('escapes text, shows red flags, and keeps every message under the limit without losing words', () => {
    const long = Array.from({ length: 2500 }, (_, i) => `w${i}`).join(' ')
    const { article: parts, decision } = draftMessages({ title: 'A < B', excerpt: null, body: [{ type: 'paragraph', text: long }], topic: 'Visa', checks: [{ level: 'error', code: 'banned_word', message: 'Có từ cấm' }], sources: [{ title: 'Nguồn', url: 'https://a.vn/?a=1&b=2' }] })
    expect(parts[0]).toContain('A &lt; B')
    expect(parts.length).toBeGreaterThan(1)
    expect(parts.every((p) => p.length <= 3800)).toBe(true)
    expect(parts.join(' ')).toContain('w2499')
    expect(decision).toContain('Có từ cấm')
    expect(decision).toContain('href="https://a.vn/?a=1&amp;b=2"')
    expect(packMessages(['a', 'b'])).toEqual(['a\n\nb'])
  })

  it('08:00 is Vietnam time; nights are silent', () => {
    expect(nextEightAm(new Date('2026-12-21T23:10:00Z')).toISOString()).toBe('2026-12-22T01:00:00.000Z') // 06:10 → today
    expect(nextEightAm(new Date('2026-12-22T00:50:00Z')).toISOString()).toBe('2026-12-23T01:00:00.000Z') // 07:50 → tomorrow
    expect(nextEightAm(new Date('2026-12-22T03:00:00Z')).toISOString()).toBe('2026-12-23T01:00:00.000Z')
    expect(quietHours(new Date('2026-12-21T23:10:00Z'))).toBe(true)
    expect(quietHours(new Date('2026-12-22T03:00:00Z'))).toBe(false)
  })

  it('finds the draft behind an edit note', () => {
    expect(jobIdOfPrompt(editPrompt('Tin\nMã bài: giả', ID))).toBe(ID)
    expect(jobIdOfPrompt('xin chào')).toBeNull()
  })
})
