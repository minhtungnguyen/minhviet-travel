import { describe, expect, it } from 'vitest'
import { findIdenticalImage, isHeic, runWithLimit } from '@/components/admin/content-editor/media-upload'
import { safeFileName } from '@/lib/media/file-name'

describe('safeFileName', () => {
  it('strips Vietnamese marks and spaces', () => {
    expect(safeFileName('Ảnh Đoàn khách (1).JPG')).toBe('anh-doan-khach-1.jpg')
    expect(safeFileName('###.png')).toBe('anh.png')
  })
})

describe('findIdenticalImage', () => {
  const files: Record<string, string> = { '/a': 'photo-A', '/b': 'photo-B' }
  const fetchFile = async (url: string) => (files[url] ? new Response(files[url]) : new Response('', { status: 404 }))

  it('returns the photo with the same bytes, not one that only has the same size', async () => {
    const candidates = [{ url: '/missing' }, { url: '/a' }, { url: '/b' }]
    expect(await findIdenticalImage(new Blob(['photo-B']), candidates, fetchFile)).toEqual({ url: '/b' })
    expect(await findIdenticalImage(new Blob(['photo-C']), candidates, fetchFile)).toBeNull()
  })

  it('treats a failed download as a different photo', async () => {
    const broken = async () => {
      throw new Error('network')
    }
    expect(await findIdenticalImage(new Blob(['photo-A']), [{ url: '/a' }], broken)).toBeNull()
  })
})

describe('isHeic', () => {
  it('spots iPhone originals by type or by name', () => {
    expect(isHeic({ type: 'image/heic', name: 'IMG_1.HEIC' })).toBe(true)
    expect(isHeic({ type: '', name: 'IMG_1.heif' })).toBe(true)
    expect(isHeic({ type: 'image/jpeg', name: 'IMG_1.jpg' })).toBe(false)
  })
})

describe('runWithLimit', () => {
  it('never runs more than the limit at once and survives a failure', async () => {
    let running = 0
    let peak = 0
    const done: number[] = []
    await runWithLimit([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      running += 1
      peak = Math.max(peak, running)
      await new Promise((r) => setTimeout(r, 5))
      running -= 1
      if (n === 3) throw new Error('boom')
      done.push(n)
    })
    expect(peak).toBe(3)
    expect(done.sort()).toEqual([1, 2, 4, 5, 6, 7])
  })
})
