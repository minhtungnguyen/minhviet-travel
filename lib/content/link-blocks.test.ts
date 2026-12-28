import { describe, expect, it } from 'vitest'
import { joinArticleBody, linkEntries, markerFor, removeKeptBlock, splitArticleBody } from '@/lib/content/article-form-codec'
import { EMPTY_LINK_FORM, formToLinkBlock, linkBlockToForm } from '@/lib/content/link-block-form'
import { isPlayableAudioUrl, parseYouTubeUrl } from '@/modules/content/domain/external-media'
import { articleBlockSchema, type ArticleBlock } from '@/modules/content/schemas/content.schema'

const ID = 'M7lc1UVf-VE'
const video: ArticleBlock = { type: 'video', videoId: ID, title: 'Phóng sự' }
const audio: ArticleBlock = { type: 'audio', url: 'https://dai.example/a.mp3', title: 'Du lịch cuối tuần', airedOn: '2026-12-20' }
const press: ArticleBlock = { type: 'press', kind: 'article', url: 'http://bao.example/x', title: 'Tour nông trại', outlet: 'Báo Mẫu' }

describe('parseYouTubeUrl', () => {
  it.each([
    [`https://www.youtube.com/watch?v=${ID}&list=abc`, { videoId: ID }],
    [`https://youtu.be/${ID}?si=x&t=90`, { videoId: ID, start: 90 }],
    [`https://m.youtube.com/watch?v=${ID}&t=1m30s`, { videoId: ID, start: 90 }],
    [`https://youtube.com/shorts/${ID}`, { videoId: ID, vertical: true }],
    [`https://www.youtube.com/live/${ID}`, { videoId: ID }],
  ])('%s', (url, expected) => expect(parseYouTubeUrl(url)).toEqual(expected))

  it.each(['https://www.youtube.com/@minhviettravel', `https://youtube.com.evil.example/watch?v=${ID}`, `javascript:alert("${ID}")`, 'https://youtu.be/ngan', 'không phải link'])(
    'rejects %s',
    (url) => expect(parseYouTubeUrl(url)).toBeNull(),
  )
})

describe('isPlayableAudioUrl', () => {
  it('plays direct https files only', () => {
    expect(isPlayableAudioUrl('https://a.example/x.MP3?v=1')).toBe(true)
    expect(isPlayableAudioUrl('http://a.example/x.mp3')).toBe(false)
    expect(isPlayableAudioUrl('https://a.example/live.m3u8')).toBe(false)
    expect(isPlayableAudioUrl('https://a.example/nghe-lai')).toBe(false)
  })
})

describe('article body', () => {
  it('keeps the blocks and their place through edit and save', () => {
    const body: ArticleBlock[] = [{ type: 'paragraph', text: 'Mở bài' }, video, audio, { type: 'paragraph', text: 'Giữa' }, press]
    const { text, kept, sources } = splitArticleBody(body)
    expect(joinArticleBody(text, kept, sources)).toEqual(body)
    expect(linkEntries(text, kept).map((e) => e.block)).toEqual([video, audio, press])
    const removed = removeKeptBlock({ text, kept }, 1)
    expect(joinArticleBody(removed.text, removed.kept, '')).toEqual(body.filter((b) => b !== audio))
  })

  it('turns a YouTube link alone on a line into a video, not one inside a sentence', () => {
    expect(joinArticleBody(`Xem:\nhttps://youtu.be/${ID}\nHết`, [], '')).toEqual([
      { type: 'paragraph', text: 'Xem:' },
      { type: 'video', videoId: ID },
      { type: 'paragraph', text: 'Hết' },
    ])
    expect(joinArticleBody(`Xem https://youtu.be/${ID} nhé`, [], '')[0].type).toBe('paragraph')
  })

  it('keeps the marker on one line whatever the title holds', () => {
    expect(markerFor(0, { ...press, title: 'a]] [[#2\nb' })).toMatch(/^\[\[#1 [^\]\n]*\]\]$/)
  })

  it('refuses script links and unknown fields', () => {
    expect(articleBlockSchema.safeParse({ ...press, url: 'javascript:alert(1)' }).success).toBe(false)
    expect(articleBlockSchema.safeParse({ ...video, videoId: '"><script>' }).success).toBe(false)
    expect(articleBlockSchema.safeParse({ ...video, html: '<iframe>' }).success).toBe(false)
  })
})

describe('dialog form', () => {
  it('round-trips every block', () => {
    for (const block of [video, { ...video, vertical: true, start: 5 }, audio, press] as Parameters<typeof linkBlockToForm>[0][]) {
      expect(formToLinkBlock(linkBlockToForm(block))).toEqual({ block })
    }
  })

  it('explains wrong links in Vietnamese', () => {
    const error = (patch: object) => (formToLinkBlock({ ...EMPTY_LINK_FORM, title: 'T', outlet: 'Đ', ...patch }) as { error?: string }).error
    expect(error({ url: '<iframe src="https://youtube.com/embed/x">' })).toContain('mã nhúng')
    expect(error({ url: 'https://facebook.com/watch?v=1' })).toContain('Báo chí')
    expect(error({ type: 'audio', url: 'https://abc.supabase.co/storage/a.mp3' })).toContain('YouTube')
    expect(error({ type: 'audio', url: `https://youtu.be/${ID}` })).toContain('Video YouTube')
    expect(error({ type: 'press', url: 'https://bao.example', outlet: '' })).toContain('tên báo')
  })
})
