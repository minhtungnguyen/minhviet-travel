'use client'

import { useState } from 'react'
import { ExternalLink, Play } from 'lucide-react'
import { YouTubeCover, YouTubePlayer } from '@/components/content/youtube-player'
import type { HaiPhongClip, HaiPhongVideoTopic } from '@/lib/hai-phong/hai-phong-videos'
import { youTubeWatchUrl } from '@/modules/content/domain/external-media'
import { cn } from '@/lib/utils'

/**
 * Cinema-style block: one large player, a playlist beside it (a swipe row
 * on phones) and a button per topic. Nothing plays until the visitor clicks.
 */
export function HaiPhongVideos({ topics, allLabel }: { topics: HaiPhongVideoTopic[]; allLabel: string }) {
  const all = topics.flatMap((t) => t.clips)
  const [topicIndex, setTopicIndex] = useState<number | null>(null)
  const [current, setCurrent] = useState<{ clip: HaiPhongClip; play: boolean }>({ clip: all[0], play: false })
  const topic = topicIndex === null ? undefined : topics[topicIndex]
  const clips = topic?.clips ?? all
  const { clip } = current

  const chooseTopic = (index: number | null) => {
    setTopicIndex(index)
    const next = index === null ? all : topics[index].clips
    // Keep a video that is on screen when it belongs to the chosen topic.
    if (!next.some((c) => c.key === clip.key)) setCurrent({ clip: next[0], play: false })
  }

  return (
    <div className="mt-10">
      {topics.length > 1 && (
        <div role="group" aria-label="Lọc video theo chủ đề" className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
          {[null, ...topics.keys()].map((index) => (
            <button
              key={index ?? 'all'}
              type="button"
              aria-pressed={index === topicIndex}
              onClick={() => chooseTopic(index)}
              className={cn(
                'min-h-11 shrink-0 whitespace-nowrap rounded-full border px-5 text-sm font-semibold transition-colors',
                index === topicIndex ? 'border-white bg-white text-mv-deep-navy' : 'border-white/30 text-white hover:border-white hover:bg-white/10',
              )}
            >
              {index === null ? allLabel : topics[index].title}
            </button>
          ))}
        </div>
      )}
      {topic?.description && <p className="-mt-3 mb-8 text-center text-sm text-white/75">{topic.description}</p>}

      <div className={cn('grid gap-6', clips.length > 1 ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : 'mx-auto max-w-4xl')}>
        <div className="min-w-0">
          <div className="relative aspect-video overflow-hidden rounded-2xl bg-black shadow-soft-lg ring-1 ring-white/15">
            <YouTubePlayer key={clip.key} videoId={clip.videoId} title={clip.title} start={clip.start} cover={clip.cover} largeCover autoPlay={current.play} />
          </div>
          <div className="mt-5" aria-live="polite">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-mv-sky-cyan">{clip.topic}</p>
            <h3 className="mt-1.5 text-balance font-display text-2xl font-bold leading-snug text-white">{clip.title}</h3>
            {clip.description && <p className="mt-2 max-w-2xl text-pretty text-base leading-relaxed text-white/80">{clip.description}</p>}
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/70">
              {clip.credit && <span>Nguồn: {clip.credit}</span>}
              <a href={youTubeWatchUrl(clip)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-white hover:underline">
                Xem trên YouTube <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </p>
          </div>
        </div>

        {clips.length > 1 && (
          // On wide screens the list takes the player's height and scrolls inside it.
          <div className="relative min-w-0">
            <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] lg:absolute lg:inset-0 lg:mx-0 lg:flex-col lg:gap-2 lg:overflow-y-auto lg:overflow-x-hidden lg:px-0 lg:pr-1">
              {clips.map((item) => {
                const active = item.key === clip.key
                return (
                  <li key={item.key} className="w-56 shrink-0 snap-start lg:w-auto">
                    <button
                      type="button"
                      aria-current={active || undefined}
                      onClick={() => setCurrent({ clip: item, play: true })}
                      className={cn('group flex w-full flex-col gap-3 rounded-xl p-2 text-left transition-colors lg:flex-row lg:items-center', active ? 'bg-white/15 ring-1 ring-white/30' : 'hover:bg-white/10')}
                    >
                      <span className="relative block aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-black lg:w-36">
                        <YouTubeCover videoId={item.videoId} src={item.cover} className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        <span className="absolute inset-0 grid place-items-center bg-black/20">
                          <span className="grid size-9 place-items-center rounded-full bg-white/90 text-mv-deep-navy">
                            <Play className="ml-0.5 size-4 fill-current" aria-hidden />
                          </span>
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-mv-sky-cyan">{item.topic}</span>
                        <span className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-white">{item.title}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
