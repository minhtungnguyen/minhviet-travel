'use client'

import { SiteInfoProvider, useSiteInfo } from '@/components/site/site-info-provider'
import { isDialable, toTel } from '@/lib/site-info/site-info'

/**
 * One page with its own hotline and Zalo (e.g. /car-rental, owner
 * 06/12/2026): header, call buttons, contact dock and forms inside read
 * these instead of Admin → Cài đặt. Anything not dialable / not a link is
 * ignored, so a typo in the CMS never leaves the page without a number.
 */
export function SiteInfoOverride({
  hotline,
  zaloHref,
  children,
}: {
  hotline?: string
  zaloHref?: string
  children: React.ReactNode
}) {
  const site = useSiteInfo()
  const phone = hotline?.trim()
  const zalo = zaloHref?.trim()
  const value = {
    ...site,
    ...(phone && isDialable(phone) && { hotline: { display: phone, tel: toTel(phone) } }),
    ...(zalo && /^https?:\/\//.test(zalo) && { zaloChatUrl: zalo }),
  }
  return <SiteInfoProvider value={value}>{children}</SiteInfoProvider>
}
