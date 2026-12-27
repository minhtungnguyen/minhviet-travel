'use client'

import { useMascot } from '@/components/mascot/mascot-provider'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { cn } from '@/lib/utils'

/**
 * Phượng inside a page: an empty tour/news list ("không tìm thấy") or a
 * form that was just sent ("hoàn tất"). Image from Admin → Nội dung trang →
 * "Trợ lý Phượng"; when "Phượng trong trang" is off, `fallback` (the old
 * icon) is shown instead, so turning the mascot off restores the old look.
 */
export function MascotArt({
  variant,
  fallback = null,
  className,
}: {
  variant: 'emptyList' | 'formSuccess'
  fallback?: React.ReactNode
  className?: string
}) {
  const content = useMascot()
  if (!content.settings.showInPages) return <>{fallback}</>
  const { image } = content[variant]
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static 512 px WebP, no optimizer (VPS hosting)
    <img
      src={optimizedSrc(image.src, 640)}
      alt={image.alt}
      width={160}
      height={160}
      loading="lazy"
      decoding="async"
      className={cn('mv-hien mx-auto size-32 object-contain sm:size-40', className)}
    />
  )
}
