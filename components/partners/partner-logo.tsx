import type { Partner } from '@/lib/partners/partners'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { cn } from '@/lib/utils'

/**
 * One partner tile: the official logo in its own colours and proportions
 * (brief item 05: no greyscale, no stretching), or the brand name set as a
 * wordmark while no logo is uploaded.
 */
export function PartnerLogo({ partner, className }: { partner: Partner; className?: string }) {
  const body = partner.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- logo from the Media Library or /public, any aspect ratio
    <img
      src={optimizedSrc(partner.logoUrl, 640)}
      alt={partner.name}
      loading="lazy"
      decoding="async"
      className="h-auto max-h-10 w-auto max-w-[85%] object-contain transition-transform duration-300 group-hover:scale-105 sm:max-h-12"
    />
  ) : (
    <span className="text-center font-display text-xs font-semibold leading-tight text-mv-deep-navy/75 transition-colors group-hover:text-mv-deep-navy sm:text-base lg:text-lg">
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
