/**
 * A photo clicked before the page's JavaScript is ready would do nothing. A
 * tiny inline script (in the root layout) remembers that click and pulses the
 * photo; the photo's button opens itself once React has taken over.
 */
export const PHOTO_OPEN_ATTR = 'data-photo-open'

/** A click older than this no longer opens the photo: the visitor has moved on. */
export const EARLY_CLICK_MAX_MS = 12_000

type EarlyClick = { el: Element; at: number; pulse?: { cancel: () => void } }

declare global {
  interface Window {
    __mvPhotoClick?: EarlyClick | null
  }
}

// Any later click replaces or clears the remembered one, so only the visitor's last action counts.
// The pulse is a Web Animation: it leaves the HTML untouched, so hydration sees no difference.
export const EARLY_PHOTO_CLICK_SCRIPT = `addEventListener('click',function(e){var p=window.__mvPhotoClick;if(p&&p.pulse)p.pulse.cancel();var b=e.target&&e.target.closest&&e.target.closest('[${PHOTO_OPEN_ATTR}]');window.__mvPhotoClick=b?{el:b,at:Date.now(),pulse:b.animate&&b.animate({opacity:[1,.6,1]},{duration:900,iterations:12})}:null},true)`

/** Forgets the remembered click and stops its pulse. */
export function clearEarlyPhotoClick() {
  window.__mvPhotoClick?.pulse?.cancel()
  window.__mvPhotoClick = null
}

/** True once if `el` is the photo the visitor clicked early, still recent and still on screen. */
export function takeEarlyPhotoClick(el: Element): boolean {
  const click = window.__mvPhotoClick
  if (!click || click.el !== el) return false
  clearEarlyPhotoClick()
  const { top, bottom } = el.getBoundingClientRect()
  return Date.now() - click.at < EARLY_CLICK_MAX_MS && bottom > 0 && top < window.innerHeight
}
