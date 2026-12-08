'use client'

import { useEffect } from 'react'
import { captureAttribution, trackContactClick } from '@/lib/attribution/browser'
import { contactChannelForLink } from '@/lib/attribution/contact-click-listener'
import { contactClickEventName, trackEvent } from '@/lib/analytics/events'

/** Where on the page a contact link sits, for GA4 (`data-track-location` wins). */
function linkLocation(link: Element): string {
  const tagged = link.closest<HTMLElement>('[data-track-location]')
  if (tagged?.dataset.trackLocation) return tagged.dataset.trackLocation
  if (link.closest('header')) return 'header'
  if (link.closest('footer')) return 'footer'
  return 'content'
}

/**
 * Two small jobs for every public page, both after paint so they cost
 * nothing on Core Web Vitals:
 * 1. remember where the visitor came from (Google, Maps, Facebook, Zalo,
 *    TikTok...), once per page load;
 * 2. count presses on contact links (Zalo, Gọi, Messenger, Chỉ đường)
 *    anywhere on the page, with one passive listener (our own table +
 *    GA4 click_phone / click_zalo / click_messenger / click_map).
 */
export function AttributionCapture() {
  useEffect(() => {
    captureAttribution()

    const onClick = (event: MouseEvent) => {
      if (window.location.pathname.startsWith('/admin')) return
      const target = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(target instanceof HTMLAnchorElement)) return
      const channel = contactChannelForLink(target.href, target.dataset.contact)
      if (!channel) return
      trackContactClick(channel)
      const eventName = contactClickEventName(channel)
      if (eventName) trackEvent(eventName, { link_location: linkLocation(target) })
    }
    document.addEventListener('click', onClick, { capture: true, passive: true })
    return () => document.removeEventListener('click', onClick, { capture: true })
  }, [])
  return null
}
