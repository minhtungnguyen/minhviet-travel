import { describe, expect, it } from 'vitest'
import { serviceClips, serviceVideosSchema, type ServiceVideosContent } from '@/lib/content/service-videos'

const clip = (youtubeUrl: string, clipTitle = 'Clip') => ({ youtubeUrl, clipTitle, description: '' })
const block = (over: Partial<ServiceVideosContent> = {}): ServiceVideosContent => ({ enabled: true, eyebrow: 'Video', title: 'Tiêu đề', description: '', clips: [], ...over })

describe('service videos', () => {
  it('reads a shared YouTube link and falls back to the block title', () => {
    const [first] = serviceClips(block({ clips: [clip('https://youtu.be/moimih577_U?si=abc', '')] }))
    expect(first).toMatchObject({ videoId: 'moimih577_U', title: 'Tiêu đề' })
  })

  it('shows nothing when switched off or when no link is pasted', () => {
    expect(serviceClips(block({ enabled: false, clips: [clip('https://youtu.be/moimih577_U')] }))).toEqual([])
    expect(serviceClips(block({ clips: [clip('')] }))).toEqual([])
  })

  it('refuses a link that is not a YouTube video', () => {
    expect(serviceVideosSchema.safeParse(block({ clips: [clip('https://example.com/a.mp4')] })).success).toBe(false)
  })
})
