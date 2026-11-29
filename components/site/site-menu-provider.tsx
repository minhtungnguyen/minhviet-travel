'use client'

import { createContext, useContext } from 'react'
import { siteMenuSeed, type SiteMenu } from '@/lib/site-menu/site-menu'

const SiteMenuContext = createContext<SiteMenu>(siteMenuSeed)

/**
 * Hands the header menu read once in the root layout to SiteHeader, which
 * is a client component and is also rendered from error boundaries.
 * Outside the provider the hook returns the seed, so the header never
 * renders empty.
 */
export function SiteMenuProvider({ value, children }: { value: SiteMenu; children: React.ReactNode }) {
  return <SiteMenuContext.Provider value={value}>{children}</SiteMenuContext.Provider>
}

export function useSiteMenu(): SiteMenu {
  return useContext(SiteMenuContext)
}
