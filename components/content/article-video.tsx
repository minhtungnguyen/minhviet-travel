import { ExternalLink } from 'lucide-react'
import { YouTubePlayer } from '@/components/content/youtube-player'
import { youTubeWatchUrl } from '@/modules/content/domain/external-media'
import { cn } from '@/lib/utils'

/** YouTube video in a post, with its name and a link to YouTube below. */
export function ArticleVideo({ videoId, title, start, vertical }: { videoId: string; title?: string; start?: number; vertical?: boolean }) {
  return (
    <figure className={cn('w-full', vertical && 'mx-auto max-w-xs')}>
      <div className={cn('relative overflow-hidden rounded-2xl bg-mv-deep-navy shadow-soft-lg', vertical ? 'aspect-[9/16]' : 'aspect-video')}>
        {/* key: a changed link in the Admin preview starts from the cover again */}
        <YouTubePlayer key={videoId} videoId={videoId} title={title || 'Video YouTube'} start={start} />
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
