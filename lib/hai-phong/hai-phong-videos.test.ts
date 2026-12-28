import { describe, expect, it } from 'vitest'
import { haiPhongContentSchema, haiPhongContentSeed } from '@/lib/hai-phong/hai-phong-content'
import { videoTopics } from '@/lib/hai-phong/hai-phong-videos'

const seed = haiPhongContentSeed.videos
const withLink = (youtubeUrl: string) => ({
  ...seed,
  topics: seed.topics.map((t, i) => (i === 1 ? { ...t, clips: [t.clips[0], { ...t.clips[1], youtubeUrl }] } : t)),
})

describe('Hải Phòng videos', () => {
  it('shows nothing until a link is pasted, or when switched off', () => {
    expect(videoTopics(seed)).toEqual([])
    expect(videoTopics({ ...withLink('https://youtu.be/M7lc1UVf-VE'), enabled: false })).toEqual([])
  })

  it('shows only topics and slots with a link; the topic name stands in for a missing title', () => {
    const topics = videoTopics(withLink('https://youtu.be/M7lc1UVf-VE?t=10'))
    expect(topics.map((t) => t.title)).toEqual(['Foodtour'])
    expect(topics[0].clips).toMatchObject([{ videoId: 'M7lc1UVf-VE', start: 10, title: 'Foodtour' }])
  })

  it('the Admin form refuses a link that is not a YouTube video', () => {
    const { videos } = haiPhongContentSchema.shape
    expect(videos.safeParse(withLink('https://youtu.be/M7lc1UVf-VE')).success).toBe(true)
    expect(videos.safeParse(withLink('https://www.youtube.com/@kenh')).success).toBe(false)
  })
})
