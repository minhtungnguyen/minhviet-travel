import { describe, expect, it } from 'vitest'
import { displayAlt, looksLikeFileName, withReadableAlts } from '@/lib/showroom/image-alt'

describe('showroom image alt', () => {
  it('spots file names and camera codes seen on production 20/12', () => {
    for (const alt of [
      'HUY_2046', 'IMG_9901', 'z4568682079081_2ce44ef754f481d5c00477ee2b217e4b', 'images (19)', '01', 'POOL',
      'ATU02976 copy', '5O4A4804', 'DELUXE SUITE 11', 'BAR _ PHONG DIEN', 'Marina-Bay-Vung-Tau-Resort-Spa',
      '6240efd4994c2cebcb43e43e72569221', 'Bản sao của Bản sao của BẢNG ĐỒNG 5 SAO', 'DHP_5194-Edit', '197561784', '', 'Ảnh',
    ]) {
      expect(looksLikeFileName(alt), alt).toBe(true)
    }
  })

  it('keeps descriptions people wrote', () => {
    for (const alt of [
      'Ban công phòng Deluxe Ocean View nhìn ra vịnh Hạ Long', 'Sảnh đón khách', 'Kids Club', 'Phòng gym', 'Lobby lounge',
      'Flamingo Cát Bà Beach Resort bên bãi Cát Cò', 'Deluxe Seaview 7', 'Nhà hàng Roza Place',
    ]) {
      expect(looksLikeFileName(alt), alt).toBe(false)
    }
  })

  it('replaces a file name with the hotel name and photo number', () => {
    expect(displayAlt('IMG_9901', 'Vinpearl Resort & Spa Hạ Long', 0)).toBe('Vinpearl Resort & Spa Hạ Long')
    expect(displayAlt('IMG_9901', 'Vinpearl Resort & Spa Hạ Long', 2)).toBe('Vinpearl Resort & Spa Hạ Long – ảnh 3')
    expect(displayAlt(' Sảnh đón khách ', 'X', 2)).toBe('Sảnh đón khách')
  })

  it('maps a whole gallery without touching other fields', () => {
    const item = { name: 'Khách sạn A', slug: 'a', gallery: [{ src: '/1.jpg', alt: 'HUY_2046', illustrative: false }, { src: '/2.jpg', alt: 'Hồ bơi ngoài trời', illustrative: false }] }
    expect(withReadableAlts(item)).toEqual({ ...item, gallery: [{ src: '/1.jpg', alt: 'Khách sạn A', illustrative: false }, { src: '/2.jpg', alt: 'Hồ bơi ngoài trời', illustrative: false }] })
  })
})
