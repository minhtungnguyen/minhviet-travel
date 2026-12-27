'use client'

import Image, { type ImageProps } from 'next/image'
import { isLibraryImage } from '@/lib/media/optimized-image'
import { useState } from 'react'

/**
 * Partner photos (Sun World, VinWonders...) are served from the partners'
 * own CDNs. If one ever disappears or is blocked, swap to a local photo of
 * the same destination instead of showing a broken image (or nothing, for
 * a logo without fallback). Partners' files are
 * loaded as-is (`unoptimized`) so our image optimizer never proxies them.
 */
export function SmartImage({ src, fallbackSrc, alt, ...props }: Omit<ImageProps, 'src'> & { src: string; fallbackSrc?: string }) {
  const [current, setCurrent] = useState(src)
  const [failed, setFailed] = useState(false)
  if (failed) return null
  // Photos uploaded to our own Library are ours to resize.
  const remote = /^https?:\/\//.test(current) && !isLibraryImage(current)
  return (
    <Image
      {...props}
      alt={alt}
      src={current}
      unoptimized={remote}
      onError={() => {
        if (fallbackSrc && current !== fallbackSrc) setCurrent(fallbackSrc)
        else setFailed(true)
      }}
    />
  )
}
