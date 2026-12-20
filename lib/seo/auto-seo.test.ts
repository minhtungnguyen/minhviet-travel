import { describe, expect, it } from 'vitest'
import { articleAutoSeo, dealAutoSeo, groupTourAutoSeo, pickSeo, showroomAutoSeo, showroomProductAutoSeo, showroomSeoInput } from './auto-seo'
import { composeMetaDescription, composeSeoTitle, fixShoutingCase, isAutoStoredSeoTitle, shortenTitle } from './meta-text'

const len = (s: string) => Array.from(s).length
const BRAND = ' | Minh Việt Travel'
const DOMAIN = 'minhviettravel.com'

/** Titles and texts taken from production on 20/12/2026. */
describe('fixShoutingCase', () => {
  it('turns shouting titles into Title Case and keeps codes', () => {
    expect(fixShoutingCase('BAY THẲNG CÁT BI (HPH) – SEOUL (INCHEON)')).toBe('Bay Thẳng Cát Bi (HPH) – Seoul (Incheon)')
    expect(fixShoutingCase('TỔ CHỨC TOUR MICE, GALA DINNER & TEAMBUILDING')).toBe('Tổ Chức Tour MICE, Gala Dinner & Teambuilding')
    expect(fixShoutingCase('LỊCH TOUR TRÙNG KHÁNH 4 NGÀY 3 ĐÊM | NO SHOPPING')).toBe('Lịch Tour Trùng Khánh 4 Ngày 3 Đêm | No Shopping')
  })
  it('fixes a shouting part even when the rest is normal', () => {
    expect(fixShoutingCase('KÝ SỰ TÂY NGUYÊN – NGÀY 2: Măng Đen – Kon Tum')).toBe('Ký Sự Tây Nguyên – Ngày 2: Măng Đen – Kon Tum')
  })
  it('leaves normal text with one abbreviation alone', () => {
    expect(fixShoutingCase('Đông Tây nước Mỹ: New York – Washington DC')).toBe('Đông Tây nước Mỹ: New York – Washington DC')
    expect(fixShoutingCase('Quảng Châu – Thâm Quyến 4N3Đ')).toBe('Quảng Châu – Thâm Quyến 4N3Đ')
  })
})

describe('composeSeoTitle', () => {
  it('always ends with the brand and stays within 60 characters', () => {
    for (const name of [
      'Nghị quyết 59/2026/QH16: Cú hích cho du lịch Việt Nam và cơ hội bứt phá tại Hải Phòng (2027 – 2036)',
      'Đông Tây nước Mỹ: New York – Washington DC – Las Vegas – Los Angeles – San Francisco',
      '❄️ TRÙNG KHÁNH 4N3Đ – HAI NGÀY KHỞI HÀNH, NHIỀU TRẢI NGHIỆM HẤP DẪN! 🇨🇳',
      'Hà Giang',
    ]) {
      const t = composeSeoTitle(name)
      expect(len(t)).toBeLessThanOrEqual(60)
      expect(t.endsWith(BRAND)).toBe(true)
    }
  })
  it('cuts at a whole part instead of mid-phrase', () => {
    expect(shortenTitle('Đông Tây nước Mỹ: New York – Washington DC – Las Vegas', 41)).toBe('Đông Tây nước Mỹ: New York')
    expect(composeSeoTitle('❄️ TRÙNG KHÁNH 4N3Đ – HAI NGÀY KHỞI HÀNH, NHIỀU TRẢI NGHIỆM HẤP DẪN! 🇨🇳')).toBe('Trùng Khánh 4N3Đ – Hai Ngày Khởi Hành | Minh Việt Travel')
  })
  it('does not add the brand twice', () => {
    expect(composeSeoTitle('Cảnh báo giả mạo Minh Việt Travel')).toBe('Cảnh báo giả mạo Minh Việt Travel')
  })
  it('adds the first qualifier that brings new words and fits', () => {
    expect(composeSeoTitle('Nesta Celia Danang Hotel', { qualifiers: ['Khách sạn Đà Nẵng', 'Đà Nẵng', 'Khách sạn'] })).toBe('Nesta Celia Danang Hotel – Khách sạn | Minh Việt Travel')
    expect(composeSeoTitle('Halora Nova', { qualifiers: ['Du thuyền 5 sao Lan Hạ'] })).toBe('Halora Nova – Du thuyền 5 sao Lan Hạ | Minh Việt Travel')
  })
})

describe('composeMetaDescription', () => {
  it('packs whole sentences and ends with the homepage domain, ≤160', () => {
    const d = composeMetaDescription(['Tour 4 ngày 3 đêm, khởi hành từ Hải Phòng.', 'Bay thẳng Shenzhen Airlines từ Cát Bi. Chợ điện tử Hoa Cường Bắc, Khách Gia cổ trấn.'])
    expect(len(d)).toBeLessThanOrEqual(160)
    expect(d.startsWith('Tour 4 ngày 3 đêm')).toBe(true)
    expect(d.endsWith(`Minh Việt Travel – ${DOMAIN}`)).toBe(true)
  })
  it('drops sentences with a price when prices are not allowed', () => {
    const d = composeMetaDescription(['Resort trên đảo Rều. Giá phòng từ 1.500.000đ/đêm. Có bể bơi vô cực.'], { noMoney: true })
    expect(d).not.toMatch(/1\.500\.000|đ\/đêm/)
    expect(d).toContain('Có bể bơi vô cực.')
  })
  it('never invents text: empty content gives only the brand line', () => {
    expect(composeMetaDescription(['', null])).toBe(`Minh Việt Travel – ${DOMAIN}`)
  })
  it('strips markdown marks and emoji', () => {
    expect(composeMetaDescription(['✈️ Hỗ trợ **đặt vé** và [visa](/visa) nhanh.'])).toBe(`Hỗ trợ đặt vé và visa nhanh. Minh Việt Travel – ${DOMAIN}`)
  })
})

describe('module formulas', () => {
  it('tour ghép: duration + departure city first, no price', () => {
    const s = groupTourAutoSeo({
      name: 'Đài Loan: Cao Hùng – Đài Trung – Đài Bắc',
      summary: 'Bay Vietnam Airlines vào Cao Hùng, ra Đài Bắc. Giá chỉ từ 12.990.000đ.',
      durationDays: 5,
      durationNights: 4,
      departureCities: ['Hà Nội'],
      countries: ['Đài Loan'],
    })
    expect(s.title).toBe('Đài Loan: Cao Hùng – Đài Trung – Đài Bắc | Minh Việt Travel')
    expect(s.description.startsWith('Tour 5 ngày 4 đêm, khởi hành từ Hà Nội.')).toBe(true)
    expect(s.description).not.toContain('12.990.000')
  })
  it('khách sạn: type and area from the record, no "Chưa xác minh", no price', () => {
    const s = showroomAutoSeo(
      showroomSeoInput({ kind: 'HOTEL', name: 'SAPA HIGHLAND RESORT & SPA', classLabel: 'Chưa xác minh', summary: 'Điểm nghỉ dưỡng tại Sa Pa. Giá từ 2 triệu/đêm.' }, 'Sapa'),
    )
    expect(s.title).toBe('Sapa Highland Resort & Spa | Minh Việt Travel')
    expect(s.description).not.toMatch(/triệu/)
  })
  it('du thuyền: adds the class and the bay when they fit', () => {
    const s = showroomAutoSeo(showroomSeoInput({ kind: 'CRUISE', name: 'Halora Nova', classLabel: 'Du thuyền 5 sao', summary: '40 cabin ban công.' }, 'Lan Hạ'))
    expect(s.title).toBe('Halora Nova – Du thuyền 5 sao Lan Hạ | Minh Việt Travel')
  })
  it('vé vui chơi / combo: type + destination', () => {
    expect(showroomProductAutoSeo({ kind: 've-vui-choi', title: 'Sun World Bà Nà Hills', destinationName: 'Đà Nẵng', summary: 'Cáp treo và Cầu Vàng.' }).title).toBe(
      'Sun World Bà Nà Hills – Đà Nẵng | Minh Việt Travel',
    )
    // Words already in the name are not repeated.
    expect(showroomProductAutoSeo({ kind: 've-vui-choi', title: 'VinWonders Nha Trang', destinationName: 'Nha Trang' }).title).toBe('VinWonders Nha Trang – Vé vui chơi | Minh Việt Travel')
    // Never half a place name ("Cát Bà" must not become "Bà").
    expect(showroomProductAutoSeo({ kind: 've-vui-choi', title: 'Vé cáp treo Cát Hải – Phù Long', destinationName: 'Cát Bà' }).title).toBe('Vé cáp treo Cát Hải – Phù Long – Cát Bà | Minh Việt Travel')
    expect(showroomProductAutoSeo({ kind: 'combo', title: 'Phú Quốc 3N2Đ', destinationName: 'Phú Quốc' }).title).toBe('Phú Quốc 3N2Đ – Combo | Minh Việt Travel')
  })
  it('bài viết: short excerpt is completed from the first paragraph', () => {
    const s = articleAutoSeo({ title: 'Sẵn sàng cho chuyến đi tiếp theo?', excerpt: 'Để Minh Việt Travel lo trọn gói!', firstParagraphs: ['Chúng tôi làm visa, vé máy bay và bảo hiểm trong ngày.'] })
    expect(s.description).toBe(`Để Minh Việt Travel lo trọn gói! Chúng tôi làm visa, vé máy bay và bảo hiểm trong ngày. Minh Việt Travel – ${DOMAIN}`)
  })
  it('ưu đãi: adds the end date', () => {
    const s = dealAutoSeo({ title: 'Combo Phú Quốc mùa xuân', excerpt: 'Combo vé máy bay và resort.', endsOn: '27/12/2026' })
    expect(s.title).toBe('Combo Phú Quốc mùa xuân – Ưu đãi | Minh Việt Travel')
    expect(s.description).toContain('Hạn đặt đến 27/12/2026.')
  })
})

describe('manual texts win', () => {
  it('pickSeo keeps typed fields and fills empty ones', () => {
    const r = pickSeo({ title: 'Tiêu đề riêng', description: '  ' }, { title: 'A', description: 'B' })
    expect(r).toMatchObject({ title: 'Tiêu đề riêng', description: 'B', titleIsAuto: false, descriptionIsAuto: true })
  })
  it('the "<title> | Minh Việt Travel" row the Admin stores is read as empty', () => {
    expect(isAutoStoredSeoTitle('Ngắm hoa anh đào | Minh Việt Travel', 'Ngắm hoa anh đào')).toBe(true)
    expect(isAutoStoredSeoTitle('', 'X')).toBe(true)
    expect(isAutoStoredSeoTitle('Hoa anh đào Nhật Bản 2027', 'Ngắm hoa anh đào')).toBe(false)
  })
})
