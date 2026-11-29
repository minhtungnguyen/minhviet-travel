'use client'

import { useEffect, useRef, useState } from 'react'
import { MapPin, Navigation } from 'lucide-react'
import { useSiteInfo } from '@/components/site/site-info-provider'

/**
 * Google Maps of the office, loaded only when it scrolls near the screen
 * (IntersectionObserver). Until then it is a light placeholder of the
 * same size, so the page has no layout shift and no Google script on
 * first load — like a shop that only unrolls the big map when a customer
 * walks up to the wall.
 *
 * Uses the plain embed URL (no API key). Coordinates from Admin → Cài đặt
 * pin it exactly; without them Google looks the address up.
 */
export function LazyOfficeMap() {
  const { address, geo, channels } = useSiteInfo()
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const directionsUrl = channels.find((c) => c.id === 'van-phong')?.href
    ?? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`

  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Every browser this site supports has IntersectionObserver; without it the map simply stays a link.
    if (!('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '300px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Without GPS, search the building address minus room/floor, which Google cannot geocode.
  const query = geo ? `${geo.latitude},${geo.longitude}` : address.replace(/^((Phòng|Tầng|P\.)\s[^,]*,\s*)+/i, '')
  const src = `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=17&hl=vi&output=embed`

  return (
    <div className="overflow-hidden rounded-3xl border border-mv-border-soft bg-white shadow-soft-lg">
      <div ref={ref} className="relative aspect-[4/3] w-full bg-mv-sky-cyan/10 sm:aspect-[16/7]">
        {visible ? (
          <iframe
            title={`Bản đồ văn phòng Minh Việt Travel: ${address}`}
            src={src}
            className="absolute inset-0 size-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-mv-slate">
            <span className="flex items-center gap-2 text-sm font-medium">
              <MapPin className="size-5 text-primary" aria-hidden /> Đang tải bản đồ…
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-sm text-mv-deep-navy">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          {address}
        </p>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-contact="map"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Navigation className="size-4" aria-hidden /> Chỉ đường
        </a>
      </div>
    </div>
  )
}
