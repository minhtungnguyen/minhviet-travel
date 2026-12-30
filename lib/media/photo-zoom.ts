/** Geometry of the full-screen photo viewer (components/media/photo-viewer.tsx). Pure, so it can be tested. */

export type Zoom = { scale: number; x: number; y: number }
export type Size = { width: number; height: number }

export const NO_ZOOM: Zoom = { scale: 1, x: 0, y: 0 }
export const MAX_ZOOM = 4
/** A small photo is enlarged at most this much on open: beyond that it only gets blurrier. */
export const MAX_ENLARGE = 1.5
/** …but always to at least this long, so opening a tiny photo never shows it smaller than on the page. */
export const MIN_SHOWN = 640

/** Largest size that shows the whole photo on the stage, without blowing up a small one. */
export function fitPhoto(photo: Size, stage: Size): Size {
  const enlarge = Math.max(MAX_ENLARGE, MIN_SHOWN / Math.max(photo.width, photo.height))
  const k = Math.min(stage.width / photo.width, stage.height / photo.height, enlarge)
  return { width: photo.width * k, height: photo.height * k }
}

/** Keeps scale within 1–4 and the photo's edges from being dragged past the stage. */
export function clampZoom(zoom: Zoom, shown: Size, stage: Size): Zoom {
  const scale = Math.min(MAX_ZOOM, Math.max(1, zoom.scale))
  if (scale === 1) return NO_ZOOM
  const limit = (size: number, room: number) => Math.max(0, (size * scale - room) / 2)
  const clamp = (v: number, max: number) => Math.min(max, Math.max(-max, v))
  return { scale, x: clamp(zoom.x, limit(shown.width, stage.width)), y: clamp(zoom.y, limit(shown.height, stage.height)) }
}

/** Zoom to `scale` keeping the point under the finger/cursor in place. `point` is measured from the stage centre. */
export function zoomAt(zoom: Zoom, scale: number, point: { x: number; y: number }): Zoom {
  const next = Math.min(MAX_ZOOM, Math.max(1, scale))
  const k = next / zoom.scale
  return { scale: next, x: point.x - (point.x - zoom.x) * k, y: point.y - (point.y - zoom.y) * k }
}
