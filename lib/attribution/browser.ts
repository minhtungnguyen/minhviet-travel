'use client'

import { classifyTouch, mergeAttribution, parseAttribution, type Attribution } from '@/lib/attribution/attribution'
import { CONTACT_CLICK_ENDPOINT, type ContactClick, type ContactClickChannel } from '@/lib/attribution/contact-click'

/**
 * Browser side of attribution: remembers where the visitor came from for
 * 30 days (localStorage) and hands it to lead forms and contact buttons.
 * Every storage call is wrapped: private mode or blocked storage only
 * loses the attribution, never breaks the page or the form.
 */

const STORAGE_KEY = 'mv_attribution'
const SESSION_KEY = 'mv_session_id'

function read(): Attribution | null {
  try {
    return parseAttribution(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

/** Call once per page load. Cheap: no network, a few string checks. */
export function captureAttribution(): Attribution | null {
  if (typeof window === 'undefined') return null
  const touch = classifyTouch({ url: window.location.href, referrer: document.referrer })
  const merged = mergeAttribution(read(), touch)
  try {
    if (merged) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged))
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // storage blocked: keep going without it
  }
  return merged
}

export function getAttribution(): Attribution | null {
  if (typeof window === 'undefined') return null
  return mergeAttribution(read(), null)
}

/** Random id for this browser tab session (no personal data). */
export function getSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY)
    if (existing) return existing
    const id = crypto.randomUUID()
    window.sessionStorage.setItem(SESSION_KEY, id)
    return id
  } catch {
    return ''
  }
}

/**
 * The name of what the visitor is looking at: the page's main heading
 * (e.g. "Tour Trương Gia Giới 5N4Đ"), else the document title without
 * the brand suffix.
 */
export function getPageTitle(): string {
  if (typeof document === 'undefined') return ''
  const heading = document.querySelector('main h1, h1')?.textContent?.replace(/\s+/g, ' ').trim()
  if (heading) return heading.slice(0, 200)
  return document.title.replace(/\s*[|–-]\s*Minh Việt Travel.*$/i, '').trim().slice(0, 200)
}

/** Current URL without click ids (they are noise for staff reading a lead). */
export function getPageUrl(): string {
  if (typeof window === 'undefined') return ''
  try {
    const url = new URL(window.location.href)
    for (const p of ['gclid', 'gbraid', 'wbraid', 'fbclid', 'ttclid', 'zarsrc', '_gl']) url.searchParams.delete(p)
    return url.toString().slice(0, 1000)
  } catch {
    return window.location.href.slice(0, 1000)
  }
}

/**
 * Logs a press on a contact button without delaying the navigation
 * (sendBeacon survives the page unloading to open Zalo or the dialer).
 */
export function trackContactClick(channel: ContactClickChannel): void {
  if (typeof window === 'undefined') return
  try {
    const attribution = getAttribution()
    const body: ContactClick = {
      channel,
      pagePath: window.location.pathname.slice(0, 500) || '/',
      pageTitle: getPageTitle() || undefined,
      firstChannel: attribution?.first.channel,
      lastChannel: attribution?.last.channel,
      sessionId: getSessionId() || undefined,
      source: attribution?.last.source,
      medium: attribution?.last.medium,
      campaign: attribution?.last.campaign,
      content: attribution?.last.content,
    }
    const json = JSON.stringify(body)
    if (navigator.sendBeacon?.(CONTACT_CLICK_ENDPOINT, new Blob([json], { type: 'application/json' }))) return
    void fetch(CONTACT_CLICK_ENDPOINT, { method: 'POST', body: json, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {})
  } catch {
    // tracking must never break a contact button
  }
}
