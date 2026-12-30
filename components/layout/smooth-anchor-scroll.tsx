'use client'

import { useEffect } from 'react'
import { isSamePageAnchor } from '@/lib/same-page-anchor'

/** Long enough for Next to start the scroll; a running animation is not cut when smooth is switched off. */
const SMOOTH_WINDOW_MS = 1500

/**
 * Smooth scrolling only for links to an anchor in the current page (mục lục,
 * "Nhận báo giá"…). Opening another page and Back/Forward must land at once,
 * so smooth is switched on per click, never left on <html> in CSS.
 */
export function SmoothAnchorScroll() {
  useEffect(() => {
    const root = document.documentElement
    let timer: number | undefined
    const stop = () => {
      window.clearTimeout(timer)
      root.style.scrollBehavior = ''
    }
    const onClick = (e: MouseEvent) => {
      stop()
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null
      if (!link || link.target === '_blank' || !isSamePageAnchor(link.href, window.location.href)) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      root.style.scrollBehavior = 'smooth'
      timer = window.setTimeout(stop, SMOOTH_WINDOW_MS)
    }
    // A plain <a href="#..."> also fires popstate (state null) just before it
    // scrolls; only real Back/Forward entries carry Next's state.
    const onPopState = (e: PopStateEvent) => {
      if (e.state !== null) stop()
    }
    // Capture phase: runs before Next's Link handles the click.
    document.addEventListener('click', onClick, true)
    window.addEventListener('popstate', onPopState)
    return () => {
      stop()
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('popstate', onPopState)
    }
  }, [])
  return null
}
