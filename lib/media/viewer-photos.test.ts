import { describe, expect, it } from 'vitest'
import { viewerPhotos } from './viewer-photos'

describe('viewerPhotos', () => {
  it('captions only words a person wrote', () => {
    const [named, file, auto, own] = viewerPhotos(
      [
        { src: '/a.jpg', alt: 'Cầu Vàng trong sương' },
        { src: '/b.jpg', alt: 'IMG_2559' },
        { src: '/c.jpg', alt: 'Đà Nẵng – ảnh 3' },
        { src: '/d.jpg', alt: 'Bãi biển Mỹ Khê', caption: 'Đoàn tại Mỹ Khê' },
      ],
      'Đà Nẵng',
    )
    expect(named.caption).toBe('Cầu Vàng trong sương')
    expect(file).toEqual({ src: '/b.jpg', alt: 'Đà Nẵng – ảnh 2', caption: undefined })
    expect(auto.caption).toBeUndefined()
    expect(own.caption).toBe('Đoàn tại Mỹ Khê')
  })
})
