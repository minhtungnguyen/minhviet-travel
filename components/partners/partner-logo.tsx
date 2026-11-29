import type { Partner } from '@/lib/partners/partners'
import { cn } from '@/lib/utils'

/**
 * One partner tile: the official logo in grey that turns to full colour on
 * hover, or the brand name set as a wordmark while no logo is uploaded.
 */
export function PartnerLogo({ partner, className }: { partner: Partner; className?: string }) {
  const body = partner.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- logo from the Media Library or /public, any aspect ratio
    <img
      src={partner.logoUrl}
      alt={partner.name}
      loading="lazy"
      decoding="async"
      className="max-h-10 w-auto max-w-[140px] object-contain opacity-70 grayscale transition duration-300 group-hover:opacity-100 group-hover:grayscale-0 sm:max-h-12"
    />
  ) : (
    <span className="text-center font-display text-base font-semibold leading-tight text-foreground/50 transition-colors group-hover:text-mv-deep-navy sm:text-lg">
      {partner.name}
    </span>
  )
  const tile = cn('group flex h-16 items-center justify-center rounded-xl px-4 sm:h-20', className)
  return partner.websiteUrl ? (
    <a href={partner.websiteUrl} target="_blank" rel="noopener nofollow" title={partner.name} className={tile}>
      {body}
    </a>
  ) : (
    <div title={partner.name} className={tile}>
      {body}
    </div>
  )
}
