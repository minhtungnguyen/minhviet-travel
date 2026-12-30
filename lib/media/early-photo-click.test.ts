import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EARLY_CLICK_MAX_MS, EARLY_PHOTO_CLICK_SCRIPT, takeEarlyPhotoClick } from './early-photo-click'

type Click = (event: { target: unknown }) => void

const photo = (top = 100) => {
  const el = { getBoundingClientRect: () => ({ top, bottom: top + 200 }), animate: () => ({ cancel: vi.fn() }), closest: () => el }
  return el as unknown as Element
}
const elsewhere = { closest: () => null }

describe('early photo click', () => {
  let click: Click
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('window', { innerHeight: 800 })
    new Function('window', 'addEventListener', EARLY_PHOTO_CLICK_SCRIPT)(window, (_: string, fn: Click) => (click = fn))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('opens the clicked photo once, and only that photo', () => {
    const [a, b] = [photo(), photo()]
    click({ target: a })
    expect(takeEarlyPhotoClick(b)).toBe(false)
    expect(takeEarlyPhotoClick(a)).toBe(true)
    expect(takeEarlyPhotoClick(a)).toBe(false)
  })

  it('forgets the photo when the visitor then clicks something else', () => {
    const a = photo()
    click({ target: a })
    click({ target: elsewhere })
    expect(takeEarlyPhotoClick(a)).toBe(false)
  })

  it('ignores an old click and a photo scrolled out of view', () => {
    const a = photo()
    click({ target: a })
    vi.advanceTimersByTime(EARLY_CLICK_MAX_MS)
    expect(takeEarlyPhotoClick(a)).toBe(false)
    const gone = photo(-500)
    click({ target: gone })
    expect(takeEarlyPhotoClick(gone)).toBe(false)
  })
})
