import { describe, expect, it } from 'vitest'
import { runWithLimit, safeFileName } from '@/components/admin/content-editor/media-upload'

describe('safeFileName', () => {
  it('strips Vietnamese marks and spaces', () => {
    expect(safeFileName('Ảnh Đoàn khách (1).JPG')).toBe('anh-doan-khach-1.jpg')
    expect(safeFileName('###.png')).toBe('anh.png')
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
