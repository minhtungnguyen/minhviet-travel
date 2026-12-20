import { describe, expect, it } from 'vitest'
import { buildMetaDescription, buildSeoTitle, cleanMetaText, truncateAtWord } from './meta-text'

const len = (s: string) => Array.from(s).length

describe('cleanMetaText', () => {
  it('removes leading emoji and the separator left behind', () => {
    expect(cleanMetaText('✈️ DOANH NGHIỆP HẢI PHÒNG – BAY QUỐC TẾ NGAY TỪ CÁT BI!')).toBe('DOANH NGHIỆP HẢI PHÒNG – BAY QUỐC TẾ NGAY TỪ CÁT BI!')
    expect(cleanMetaText('🔥 – Ưu đãi 🇻🇳 Tết  2027 👍🏽')).toBe('Ưu đãi Tết 2027')
  })
  it('keeps Vietnamese letters and digits intact', () => {
    expect(cleanMetaText('Vịnh Hạ Long – Cát Bà 2026')).toBe('Vịnh Hạ Long – Cát Bà 2026')
  })
})

describe('truncateAtWord', () => {
  it('leaves short text alone', () => {
    expect(truncateAtWord('Hải Phòng', 60)).toBe('Hải Phòng')
  })
  it('cuts at a word boundary and adds an ellipsis within the limit', () => {
    const out = truncateAtWord('Minh Việt Travel tham dự Hội nghị xúc tiến, quảng bá và kết nối phát triển du lịch Hải Phòng', 60)
    expect(len(out)).toBeLessThanOrEqual(60)
    expect(out.endsWith('…')).toBe(true)
    expect(out).toBe('Minh Việt Travel tham dự Hội nghị xúc tiến, quảng bá và kết…')
  })
})

describe('buildSeoTitle', () => {
  it('adds the brand when it fits', () => {
    expect(buildSeoTitle('Ngắm hoa anh đào Nhật Bản')).toBe('Ngắm hoa anh đào Nhật Bản | Minh Việt Travel')
  })
  it('always keeps the brand (owner 20/12/2026): cuts long titles at a part, softens ALL CAPS; never over 60', () => {
    const out = buildSeoTitle('✈️ DOANH NGHIỆP HẢI PHÒNG – BAY QUỐC TẾ NGAY TỪ CÁT BI!')
    expect(out).toBe('Doanh Nghiệp Hải Phòng | Minh Việt Travel')
    const long = buildSeoTitle('Nghị quyết 59/2026/QH16: Cú hích cho du lịch Việt Nam và cơ hội bứt phá tại Hải Phòng (2027 – 2036)')
    expect(len(long)).toBeLessThanOrEqual(60)
    expect(long.startsWith('Nghị quyết 59/2026/QH16')).toBe(true)
    expect(long.endsWith(' | Minh Việt Travel')).toBe(true)
  })
  it('supports another brand suffix', () => {
    expect(buildSeoTitle('Combo Đà Nẵng', ' | Ưu đãi Minh Việt Travel')).toBe('Combo Đà Nẵng | Ưu đãi Minh Việt Travel')
  })
})

describe('buildMetaDescription', () => {
  it('keeps descriptions at most 160 characters', () => {
    const text = 'Từ 2027, doanh nghiệp Hải Phòng có thể bay quốc tế ngay tại sân bay Cát Bi. '.repeat(4)
    const out = buildMetaDescription(`✈️ ${text}`)
    expect(len(out)).toBeLessThanOrEqual(160)
    expect(out.startsWith('Từ 2027')).toBe(true)
  })
  it('returns an empty string for empty input', () => {
    expect(buildMetaDescription(null)).toBe('')
  })
})
