'use client'

import { useState } from 'react'
import { Play } from 'lucide-react'
import { optimizedSrc } from '@/lib/media/optimized-image'

/** Cover of a YouTube video: our own photo, or YouTube's large cover (small one when no large cover exists). */
export function YouTubeCover({ videoId, src, large, className }: { videoId: string; src?: string; large?: boolean; className?: string }) {
  const small = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
  const [missing, setMissing] = useState(false)
  // YouTube answers a missing large cover with a 120px grey picture, not an error.
  const check = (img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0 && img.naturalWidth <= 120) setMissing(true)
  }
  const url = src ? optimizedSrc(src, large ? 1200 : 640) : large && !missing ? `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg` : small
  return (
    // eslint-disable-next-line @next/next/no-img-element -- YouTube's own cover, served by YouTube
    <img src={url} alt="" loading="lazy" ref={check} onLoad={(e) => check(e.currentTarget)} onError={() => setMissing(true)} className={className} />
  )
}

/**
 * Fills its parent (which sets the ratio). Only the cover loads with the
 * page; YouTube's player (about 1 MB of scripts) loads on play.
 */
export function YouTubePlayer({
  videoId,
  title,
  start,
  cover,
  largeCover,
  autoPlay = false,
}: {
  videoId: string
  title: string
  start?: number
  cover?: string
  largeCover?: boolean
  /** Start at once: only after the visitor clicked something that means "play". */
  autoPlay?: boolean
}) {
  const [playing, setPlaying] = useState(autoPlay)
  if (playing) {
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1${start ? `&start=${start}` : ''}`}
        title={title}
        className="absolute inset-0 size-full border-0"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        // YouTube refuses to play (error 153) when it cannot see which site embeds it.
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    )
  }
  return (
    <button type="button" onClick={() => setPlaying(true)} aria-label={`Phát video: ${title}`} className="group absolute inset-0 size-full">
      <YouTubeCover videoId={videoId} src={cover} large={largeCover} className="size-full object-cover" />
      <span className="absolute inset-0 grid place-items-center bg-black/15 transition-colors group-hover:bg-black/30">
        <span className="grid size-16 place-items-center rounded-full bg-[#e50914] text-white shadow-lg transition-transform group-hover:scale-110">
          <Play className="ml-1 size-7 fill-current" aria-hidden />
        </span>
      </span>
    </button>
  )
}
