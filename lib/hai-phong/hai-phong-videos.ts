import { parseYouTubeUrl } from '@/modules/content/domain/external-media'
import type { HaiPhongContent } from '@/lib/hai-phong/hai-phong-content'

export type HaiPhongClip = {
  key: string
  videoId: string
  start?: number
  title: string
  topic: string
  description: string
  credit: string
  cover?: string
}
export type HaiPhongVideoTopic = { title: string; description: string; clips: HaiPhongClip[] }

/** Topics that have at least one pasted YouTube link; empty slots and topics are left out. */
export function videoTopics(videos: HaiPhongContent['videos']): HaiPhongVideoTopic[] {
  if (!videos.enabled) return []
  return videos.topics.flatMap((topic, t) => {
    const clips = topic.clips.flatMap((clip, i): HaiPhongClip[] => {
      const ref = parseYouTubeUrl(clip.youtubeUrl)
      if (!ref) return []
      return [
        {
          key: `${t}-${i}`,
          videoId: ref.videoId,
          start: ref.start,
          title: clip.clipTitle || topic.title,
          topic: topic.title,
          description: clip.description,
          credit: clip.credit,
          cover: clip.cover?.src,
        },
      ]
    })
    return clips.length ? [{ title: topic.title, description: topic.description, clips }] : []
  })
}
