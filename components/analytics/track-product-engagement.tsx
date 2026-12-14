'use client'

import { useEffect } from 'react'

const ENDPOINT = '/api/v1/public/product-engagement'

function send(kind: 'view' | 'interest', path?: string | null) {
  try {
    const target = path && path.startsWith('/') ? path : window.location.pathname
    const json = JSON.stringify({ kind, path: target.slice(0, 500) || '/' })
    if (navigator.sendBeacon?.(ENDPOINT, new Blob([json], { type: 'application/json' }))) return
    void fetch(ENDPOINT, { method: 'POST', body: json, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {})
  } catch {
    // counting must never break the page
  }
}

/**
 * For the "Xem nhiều / Được quan tâm nhiều" tags (migrations/0070): one
 * view when a product detail page opens, and one "quan tâm" when the
 * visitor presses a link marked `data-book-external` ("Đặt vé" to the
 * ticket site). The attribute may hold the product page path (listing
 * pages); empty means "this page". The server counts each visitor once a
 * day and ignores bots and logged-in staff. Renders nothing.
 */
export function TrackProductEngagement({ view = true }: { view?: boolean }) {
  useEffect(() => {
    if (view) send('view')
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest('a[data-book-external]') : null
      if (target) send('interest', target.getAttribute('data-book-external'))
    }
    document.addEventListener('click', onClick, { capture: true })
    return () => document.removeEventListener('click', onClick, { capture: true })
  }, [view])
  return null
}
