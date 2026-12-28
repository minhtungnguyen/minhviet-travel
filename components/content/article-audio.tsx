'use client'

import { useState } from 'react'
import { ExternalLink, Radio } from 'lucide-react'
import { formatCalendarDate, isPlayableAudioUrl } from '@/modules/content/domain/external-media'

/** Radio programme: a player for a direct audio file, otherwise a button to the station's page. */
export function ArticleAudio({ url, title, station, airedOn }: { url: string; title: string; station?: string; airedOn?: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const playable = isPlayableAudioUrl(url) && failedUrl !== url
  const meta = [station, airedOn && `Phát sóng ${formatCalendarDate(airedOn)}`].filter(Boolean).join(' · ')
  return (
    <section aria-label={`Nghe: ${title}`} className="rounded-2xl border border-mv-border-soft bg-mv-mist-blue/40 p-5">
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-mv-journey-blue text-white">
          <Radio className="size-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="font-display text-lg font-bold leading-snug text-mv-deep-navy">{title}</p>
          {meta && <p className="mt-1 text-sm text-muted-foreground">{meta}</p>}
        </div>
      </div>
      {playable ? (
        <audio controls preload="none" src={url} onError={() => setFailedUrl(url)} className="mt-4 w-full">
          <a href={url}>Nghe chương trình</a>
        </audio>
      ) : (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-mv-journey-blue px-5 text-sm font-semibold text-white hover:opacity-90"
        >
          Nghe trên trang của đài <ExternalLink className="size-4" aria-hidden />
        </a>
      )}
    </section>
  )
}
