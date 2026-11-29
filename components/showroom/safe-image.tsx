'use client'

import Image, { type ImageProps } from 'next/image'
import { useState } from 'react'

/**
 * next/image that swaps to a local stand-in if the photo fails to load.
 * Supplier photos are served straight from their sites (e.g.
 * ambassadorcruise.com); if a supplier moves or removes a file, the card
 * still shows a picture instead of a broken frame.
 */
export function SafeImage({ fallbackSrc = '/images/combo/ha-long-cruise.jpg', src, alt, ...props }: ImageProps & { fallbackSrc?: string }) {
  const [failed, setFailed] = useState(false)
  return <Image {...props} alt={alt} src={failed ? fallbackSrc : src} onError={() => setFailed(true)} />
}
