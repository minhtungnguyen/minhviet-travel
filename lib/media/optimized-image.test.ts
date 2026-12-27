import { describe, expect, it } from 'vitest'
import { isLibraryImage, optimizedSrc } from '@/lib/media/optimized-image'

const photo = 'https://abc.supabase.co/storage/v1/object/public/media-public/11-anh.jpg'

describe('optimizedSrc', () => {
  it('sends Library photos through our own resizer', () => {
    const url = optimizedSrc(photo, 1200)
    expect(url.startsWith('/_next/image?')).toBe(true)
    expect(url).toContain(encodeURIComponent(photo))
    expect(url).toContain('w=1200')
  })
  it('leaves site files, SVG, suppliers and private links unchanged', () => {
    for (const src of ['', '/images/a.webp', photo.replace('.jpg', '.svg'), 'https://static.vinwonders.com/a.jpg', 'https://abc.supabase.co/storage/v1/object/sign/media-private/a.jpg?token=x']) {
      expect(optimizedSrc(src, 640)).toBe(src)
      expect(isLibraryImage(src)).toBe(false)
    }
  })
})
