import { describe, expect, it } from 'vitest'
import { clampZoom, fitPhoto, NO_ZOOM, zoomAt } from './photo-zoom'

const stage = { width: 1200, height: 800 }

describe('fitPhoto', () => {
  it('shows a large photo whole', () => {
    expect(fitPhoto({ width: 2400, height: 1200 }, stage)).toEqual({ width: 1200, height: 600 })
    expect(fitPhoto({ width: 1000, height: 1600 }, stage)).toEqual({ width: 500, height: 800 })
  })
  it('enlarges a small photo at most 1.5 times', () => {
    expect(fitPhoto({ width: 600, height: 300 }, stage)).toEqual({ width: 900, height: 450 })
  })
  it('still shows a tiny photo at a useful size', () => {
    expect(fitPhoto({ width: 160, height: 80 }, stage)).toEqual({ width: 640, height: 320 })
  })
})

describe('zoom', () => {
  it('keeps the tapped point in place', () => {
    const z = zoomAt(NO_ZOOM, 2, { x: 100, y: -50 })
    expect(z).toEqual({ scale: 2, x: -100, y: 50 })
  })
  it('never drags the photo past its edges and resets at 1', () => {
    expect(clampZoom({ scale: 2, x: 9999, y: -9999 }, { width: 1200, height: 600 }, stage)).toEqual({ scale: 2, x: 600, y: -200 })
    expect(clampZoom({ scale: 0.4, x: 50, y: 50 }, { width: 1200, height: 600 }, stage)).toEqual(NO_ZOOM)
    expect(clampZoom({ scale: 9, x: 0, y: 0 }, { width: 1200, height: 600 }, stage).scale).toBe(4)
  })
})
