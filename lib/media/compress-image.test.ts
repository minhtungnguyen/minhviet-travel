import { describe, expect, it } from 'vitest'
import { PHOTO_PRESETS, canCompress, fitWithin, pickEncoding, renamedFor } from '@/lib/media/compress-image'

describe('fitWithin', () => {
  it('fits the longest side, keeps the ratio, never enlarges', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 })
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 })
  })
})

describe('pickEncoding', () => {
  const kb = (n: number) => ({ size: n * 1024 })
  it('stops at the first file under 300 KB', async () => {
    const sizes = [500, 280, 100]
    let calls = 0
    expect(await pickEncoding(PHOTO_PRESETS.normal, async () => kb(sizes[calls++]))).toEqual(kb(280))
    expect(calls).toBe(2)
  })
  it('keeps the lightest when a very detailed photo never gets there', async () => {
    const sizes = [900, 700, 600, 500, 400]
    expect(await pickEncoding(PHOTO_PRESETS.normal, async () => kb(sizes.shift()!))).toEqual(kb(400))
  })
  it('gives null when the browser cannot write the format', async () => {
    expect(await pickEncoding(PHOTO_PRESETS.normal, async () => null)).toBeNull()
  })
})

it('leaves SVG, GIF and documents alone, and names the new file', () => {
  expect(['image/svg+xml', 'image/gif', 'application/pdf'].some(canCompress)).toBe(false)
  expect(canCompress('image/png')).toBe(true)
  expect(renamedFor('Ảnh đoàn.JPG', 'image/webp')).toBe('Ảnh đoàn.webp')
})
