'use client'

import { useEffect } from 'react'
import { captureAttribution, trackContactClick } from '@/lib/attribution/browser'
import { contactChannelForLink } from '@/lib/attribution/contact-click-listener'

/**
 * Two small jobs for every public page, both after paint so they cost
 * nothing on Core Web Vitals:
 * 1. remember where the visitor came from (Google, Maps, Facebook, Zalo,
 *    TikTok...), once per page load;
 * 2. count presses on contact links (Zalo, Gọi, Messenger, Chỉ đường)
 *    anywhere on the page, with one passive listener.
 */
export function AttributionCapture() {
  useEffect(() => {
    captureAttribution()

    const onClick = (event: MouseEvent) => {
      if (window.location.pathname.startsWith('/admin')) return
      const target = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(target instanceof HTMLAnchorElement)) return
      const channel = contactChannelForLink(target.href, target.dataset.contact)
      if (channel) trackContactClick(channel)
    }
    document.addEventListener('click', onClick, { capture: true, passive: true })
    return () => document.removeEventListener('click', onClick, { capture: true })
  }, [])
  return null
}
