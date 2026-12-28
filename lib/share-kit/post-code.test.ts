import { describe, expect, it } from 'vitest'
import { findPostCodes, normalizePostCode, postCodeLine, postWithCode } from '@/lib/share-kit/post-code'
import { shareKitContentSchema, shareKitContentSeed } from '@/lib/share-kit/share-kit-content'

describe('findPostCodes', () => {
  it('reads the ways customers write a code', () => {
    for (const text of ['Nhắn mã HQ47', 'cho mình hỏi hq47 nhé', 'mã: HQ 47 ạ', 'ma hq-47', 'mã bài là "HQ47"', 'https://x.vn/a?utm_content=HQ47']) {
      expect(findPostCodes(text), text).toEqual(['HQ47'])
    }
  })
  it('puts the code after "mã" first and leaves phones, dates and words alone', () => {
    expect(findPostCodes('Bay VN72 rồi, mã HQ47 nhé')).toEqual(['HQ47', 'VN72'])
    expect(findPostCodes('0912345678, đi 25/12, 4 người lớn 2 trẻ em, 3N2Đ, CCCD 031088001234, HQ4712')).toEqual([])
  })
  it('normalises what staff type', () => {
    expect(normalizePostCode(' hq 47 ')).toBe('HQ47')
    expect(normalizePostCode('không nhớ')).toBe('')
  })
})

describe('postWithCode', () => {
  const post = { channel: 'facebook' as const, caption: 'Hàn Quốc 5N4Đ\nXem: https://x.vn/a?utm_campaign=c&utm_content=share-kit\n\n#MinhVietTravel #HanQuoc', shareUrl: 'https://x.vn/a?utm_campaign=c&utm_content=share-kit', postCode: 'HQ47' }
  const line = postCodeLine(shareKitContentSeed.codeLines, 'group_tour', 'HQ47')

  it('adds the line above the closing hashtags and names the post in every link', () => {
    expect(postWithCode(post, line)).toEqual({
      caption: 'Hàn Quốc 5N4Đ\nXem: https://x.vn/a?utm_campaign=c&utm_content=HQ47\n\nNhắn mã HQ47 để nhận lịch trình và ngày khởi hành.\n\n#MinhVietTravel #HanQuoc',
      shareUrl: 'https://x.vn/a?utm_campaign=c&utm_content=HQ47',
    })
  })
  it('keeps a hashtag inside a sentence in place', () => {
    expect(postWithCode({ ...post, caption: 'Đi #HaLong' }, line).caption).toBe(`Đi #HaLong\n\n${line}`)
  })
  it('changes nothing before the post has a code, and never passes the channel limit', () => {
    expect(postCodeLine(shareKitContentSeed.codeLines, 'group_tour', '')).toBe('')
    expect(postWithCode({ ...post, postCode: '' }, '')).toEqual({ caption: post.caption, shareUrl: post.shareUrl })
    const long = 'a'.repeat(4990)
    expect(postWithCode({ ...post, caption: long }, line).caption).toBe(long)
  })
  it('CMS refuses a sentence without {ma}; an empty one switches it off', () => {
    const withLine = (deal: string) => shareKitContentSchema.safeParse({ ...shareKitContentSeed, codeLines: { ...shareKitContentSeed.codeLines, deal } }).success
    expect(withLine('Nhắn tin ngay')).toBe(false)
    expect(withLine('')).toBe(true)
  })
})
