'use client'

import { useEffect, useRef } from 'react'
import { looksLikeContact, trackEvent } from '@/lib/analytics/events'

/** How long the visitor must stop typing before the term counts as one search. */
export const SEARCH_IDLE_MS = 1500

/**
 * GA4 `search` for search boxes that filter as you type (tour ghép, visa,
 * vé vui chơi). Without the pause, "Nhật Bản" would arrive as 8 searches
 * ("N", "Nh", "Nhậ"...). Terms under 2 characters and a term equal to the
 * last one sent are skipped, and so is a term that looks like an email or
 * phone number.
 *
 * The article search (/tin-tuc?q=) is a normal page load, which GA4's
 * Enhanced Measurement already reports as `view_search_results`, so it
 * does not use this hook (no double count).
 */
export function useTrackSearch(term: string, searchArea: string) {
  const lastSent = useRef('')
  useEffect(() => {
    const value = term.trim()
    // A typed phone number or email is not sent at all (not even as an empty search).
    if (value.length < 2 || value.toLowerCase() === lastSent.current || looksLikeContact(value)) return
    const timer = window.setTimeout(() => {
      lastSent.current = value.toLowerCase()
      trackEvent('search', { search_term: value, search_area: searchArea })
    }, SEARCH_IDLE_MS)
    return () => window.clearTimeout(timer)
  }, [term, searchArea])
}
