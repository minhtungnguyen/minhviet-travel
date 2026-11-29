'use client'

import type { ComponentProps } from 'react'
import { MVButton } from '@/components/mv/mv-button'
import { useSiteInfo } from '@/components/site/site-info-provider'

/**
 * Small client leaves for server components that only need to print a
 * company fact (hotline, email) from Admin → Cài đặt without turning the
 * whole section into a client component.
 */

export function HotlineText() {
  return <>{useSiteInfo().hotline.display}</>
}

export function EmailText() {
  return <>{useSiteInfo().email}</>
}

export function SupportHoursText() {
  return <>{useSiteInfo().supportHours}</>
}

/** An <a href="tel:…"> to the main hotline. */
export function HotlineAnchor(props: Omit<ComponentProps<'a'>, 'href'>) {
  const { hotline } = useSiteInfo()
  return <a href={`tel:${hotline.tel}`} {...props} />
}

/** MVButton that calls the main hotline. */
export function HotlineButton(props: Omit<ComponentProps<typeof MVButton>, 'href'>) {
  const { hotline } = useSiteInfo()
  return <MVButton href={`tel:${hotline.tel}`} {...props} />
}
