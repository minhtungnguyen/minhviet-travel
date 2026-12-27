'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Image from 'next/image'
import { cn } from '@/lib/utils'
import type { HeroScene } from '@/types/homepage'

const ROTATE_MS = 7000
/** The next video starts downloading this long before its turn. */
const PRELOAD_LEAD_MS = 4000
const RETRY_MS = 500

/** Computers only, and never for visitors who asked for less motion or less data. */
const VIDEO_QUERY = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)'

function subscribeVideoAllowed(callback: () => void) {
  const query = window.matchMedia(VIDEO_QUERY)
  query.addEventListener('change', callback)
  return () => query.removeEventListener('change', callback)
}

function getVideoAllowed() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return window.matchMedia(VIDEO_QUERY).matches && !connection?.saveData
}

/** Server and first client render: photo only, so no phone ever requests a video. */
const getVideoAllowedServer = () => false

/**
 * Hero background, edited in Admin → Nội dung trang → Trang chủ → "Ảnh bìa
 * đầu trang" (scenes: a photo, plus an optional .mp4).
 *
 * Phones and tablets show the first photo and download no video. Computers
 * play one video at a time: the first starts once the page has loaded, each
 * next one is fetched shortly before its turn and only fades in when it can
 * play, so the photo or the previous clip stays up on a slow line.
 */
export function HeroVideoRotator({ scenes }: { scenes: HeroScene[] }) {
  const videoAllowed = useSyncExternalStore(subscribeVideoAllowed, getVideoAllowed, getVideoAllowedServer)
  const [first] = scenes

  return (
    <>
      <Image src={first.image.src} alt={first.image.alt} fill priority sizes="100vw" className="object-cover object-center" />
      {videoAllowed && <RotatingScenes scenes={scenes} />}
    </>
  )
}

function RotatingScenes({ scenes }: { scenes: HeroScene[] }) {
  const [pageLoaded, setPageLoaded] = useState(false)
  const [active, setActive] = useState(0)
  /** Scenes 0..mounted-1 are in the page; the rest have not been requested. */
  const [mounted, setMounted] = useState(1)
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([])

  useEffect(() => {
    const start = () => setPageLoaded(true)
    if (document.readyState === 'complete') {
      const id = window.setTimeout(start, 0)
      return () => window.clearTimeout(id)
    }
    window.addEventListener('load', start, { once: true })
    return () => window.removeEventListener('load', start)
  }, [])

  useEffect(() => {
    if (!pageLoaded || scenes.length < 2) return
    const next = (active + 1) % scenes.length
    let switchTimer = 0
    const preloadTimer = window.setTimeout(() => setMounted((n) => Math.max(n, next + 1)), ROTATE_MS - PRELOAD_LEAD_MS)
    const trySwitch = () => {
      const video = videoRefs.current[next]
      if (scenes[next].video && (!video || video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA)) {
        switchTimer = window.setTimeout(trySwitch, RETRY_MS)
        return
      }
      setActive(next)
    }
    switchTimer = window.setTimeout(trySwitch, ROTATE_MS)
    return () => {
      window.clearTimeout(preloadTimer)
      window.clearTimeout(switchTimer)
    }
  }, [active, pageLoaded, scenes])

  // Only the visible clip plays, and none while the tab is in the background.
  useEffect(() => {
    if (!pageLoaded) return
    const sync = () => {
      videoRefs.current.forEach((video, i) => {
        if (!video) return
        if (i === active && !document.hidden) video.play().catch(() => {})
        else video.pause()
      })
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [active, pageLoaded])

  if (!pageLoaded) return null

  return scenes.slice(0, mounted).map((scene, i) => {
    const layer = cn('object-cover object-center transition-opacity duration-1000 ease-in-out', i === active ? 'opacity-100' : 'opacity-0')
    if (!scene.video) {
      // The first photo is already underneath, as the base layer.
      return <Image key={i} src={scene.image.src} alt="" fill sizes="100vw" className={layer} />
    }
    return (
      <video
        key={i}
        ref={(el) => {
          videoRefs.current[i] = el
        }}
        className={cn('absolute inset-0 size-full', layer)}
        src={scene.video}
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden
      />
    )
  })
}
