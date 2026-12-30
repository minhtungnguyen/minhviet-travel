import { YouTubePlayer } from '@/components/content/youtube-player'
import { serviceClips, type ServiceVideosContent } from '@/lib/content/service-videos'
import { cn } from '@/lib/utils'

/** One large player for a single video, two columns for more. Nothing plays until the visitor clicks. */
export function ServiceVideos({ videos }: { videos: ServiceVideosContent }) {
  const clips = serviceClips(videos)
  if (!clips.length) return null
  const single = clips.length === 1
  return (
    <section id="video" className="section-py-lg scroll-mt-28 bg-mv-deep-navy text-white">
      <div className="container-mv">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-mv-sky-cyan">{videos.eyebrow}</p>
          <h2 className="mt-3 text-balance font-display text-3xl font-bold leading-tight text-white md:text-4xl">{videos.title}</h2>
          {videos.description && <p className="mt-3 text-pretty text-base leading-relaxed text-white/80">{videos.description}</p>}
        </div>
        <ul className={cn('mt-10 grid gap-8', single ? 'mx-auto max-w-4xl' : 'md:grid-cols-2')}>
          {clips.map((clip) => (
            <li key={clip.key} className="min-w-0">
              <div className="relative aspect-video overflow-hidden rounded-2xl bg-black shadow-soft-lg ring-1 ring-white/15">
                <YouTubePlayer videoId={clip.videoId} title={clip.title} start={clip.start} cover={clip.cover} largeCover />
              </div>
              <h3 className={cn('mt-4 text-balance font-display text-xl font-bold text-white', single && 'text-center')}>{clip.title}</h3>
              {clip.description && <p className={cn('mt-1.5 text-pretty text-base leading-relaxed text-white/80', single && 'text-center')}>{clip.description}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
