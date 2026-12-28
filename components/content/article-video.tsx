'use client'

import { useState } from 'react'
import { ExternalLink, Play } from 'lucide-react'
import { youTubeWatchUrl } from '@/modules/content/domain/external-media'
import { cn } from '@/lib/utils'

/**
 * YouTube video in a post. Only the cover photo loads with the page; the
 * player (about 1 MB of scripts) loads when the visitor presses play.
 */
export function ArticleVideo({ videoId, title, start, vertical }: { videoId: string; title?: string; start?: number; vertical?: boolean }) {
  const [playing, setPlaying] = useState(false)
  const name = title || 'Video YouTube'
  return (
    <figure className={cn('w-full', vertical && 'mx-auto max-w-xs')}>
      <div className={cn('relative overflow-hidden rounded-2xl bg-mv-deep-navy shadow-soft-lg', vertical ? 'aspect-[9/16]' : 'aspect-video')}>
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1${start ? `&start=${start}` : ''}`}
            title={name}
            className="absolute inset-0 size-full border-0"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            // YouTube refuses to play (error 153) when it cannot see which site embeds it.
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} aria-label={`Phát video: ${name}`} className="group absolute inset-0 size-full">
            {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own cover, served by YouTube */}
            <img src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} alt="" loading="lazy" className="size-full object-cover" />
            <span className="absolute inset-0 grid place-items-center bg-black/15 transition-colors group-hover:bg-black/30">
              <span className="grid size-16 place-items-center rounded-full bg-[#e50914] text-white shadow-lg transition-transform group-hover:scale-110">
                <Play className="ml-1 size-7 fill-current" aria-hidden />
              </span>
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>{title}</span>
        <a href={youTubeWatchUrl({ videoId, start })} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-mv-journey-blue hover:underline">
          Xem trên YouTube <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </figcaption>
    </figure>
  )
}
