import { z } from 'zod'
import { parseYouTubeUrl } from '@/modules/content/domain/external-media'

/**
 * Real videos of one service (team building, tour học sinh…), pasted as
 * YouTube links in Admin → Nội dung trang. Any service page can add this
 * block: put `serviceVideosSchema` in its content schema and render
 * `<ServiceVideos>`. Videos are never stored on our own servers.
 */
export const serviceVideosSchema = z.object({
  /** Tắt thì khối ẩn hẳn. */
  enabled: z.boolean(),
  eyebrow: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(400),
  /** Chưa có link nào thì khối tự ẩn. */
  clips: z
    .array(
      z.object({
        youtubeUrl: z
          .string()
          .trim()
          .max(300)
          .refine((v) => v === '' || parseYouTubeUrl(v) !== null, 'Hãy dán link của một video YouTube (vd. https://youtu.be/…)'),
        clipTitle: z.string().trim().max(160),
        description: z.string().trim().max(400),
        /** Để trống thì dùng ảnh bìa của YouTube. */
        cover: z.object({ src: z.string().trim().min(1).max(500), alt: z.string().trim().min(1).max(200) }).optional(),
      }),
    )
    .max(6),
})

export type ServiceVideosContent = z.infer<typeof serviceVideosSchema>

export const SERVICE_VIDEOS_LABEL = 'Video thực tế (link YouTube)'

/** The clips to show; empty when the block is off or no link is pasted yet. */
export function serviceClips(videos: ServiceVideosContent) {
  if (!videos.enabled) return []
  return videos.clips.flatMap((clip, index) => {
    const ref = parseYouTubeUrl(clip.youtubeUrl)
    if (!ref) return []
    return [{ key: `${index}-${ref.videoId}`, videoId: ref.videoId, start: ref.start, title: clip.clipTitle || videos.title, description: clip.description, cover: clip.cover?.src }]
  })
}
