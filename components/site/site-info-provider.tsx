'use client'

import { createContext, useContext } from 'react'
import { SITE_INFO_FALLBACK, type SiteInfo } from '@/lib/site-info/site-info'

const SiteInfoContext = createContext<SiteInfo>(SITE_INFO_FALLBACK)

/**
 * Hands the company facts read once in the root layout to every client
 * component (header, footer, popup, call buttons), including the ones
 * rendered from error boundaries. Outside the provider the hook still
 * returns the fallback, so nothing ever renders empty.
 */
export function SiteInfoProvider({ value, children }: { value: SiteInfo; children: React.ReactNode }) {
  return <SiteInfoContext.Provider value={value}>{children}</SiteInfoContext.Provider>
}

export function useSiteInfo(): SiteInfo {
  return useContext(SiteInfoContext)
}
