import { describe, expect, it } from 'vitest'
import { buildThreads, checkComment, kindAllowed, pageVariant, type PublicCommentRow } from '@/lib/comments/comments'
import { COMMENT_CMS_KEY, commentContentSchema, commentContentSeed } from '@/lib/comments/comment-content'
import { CMS_PAGES } from '@/lib/cms/page-registry'

const ok = { authorName: 'Lan Anh', body: 'Tour này có phù hợp với người lớn tuổi không ạ?' }

describe('Bình luận & Chia sẻ (brief mục 19)', () => {
  it('CMS seed is valid and registered', () => {
    expect(commentContentSchema.safeParse(commentContentSeed).success).toBe(true)
    expect(CMS_PAGES[COMMENT_CMS_KEY].key).toBe(COMMENT_CMS_KEY)
  })

  it('seed copy holds no fake proof or boastful claims', () => {
    const all = JSON.stringify(commentContentSeed).toLowerCase()
    for (const banned of ['hàng đầu', 'năm kinh nghiệm', '5 sao', '★', 'đánh giá trung bình', 'trong vòng 24']) expect(all, banned).not.toContain(banned)
  })

  it('accepts posts only on tour and article detail pages, with the right kinds', () => {
    expect(pageVariant('/tour/tokyo')).toBe('tour')
    expect(pageVariant('/tour-ghep-quoc-te/quang-chau-tham-quyen-4n3d')).toBe('tour')
    expect(pageVariant('/tour-ghep-trong-nuoc/sapa-2n1d')).toBe('tour')
    expect(pageVariant('/tin-tuc/bai-viet')).toBe('article')
    expect(pageVariant('/tin-tuc')).toBeNull()
    expect(pageVariant('/admin/binh-luan')).toBeNull()
    expect(pageVariant('https://evil.example/tour/x')).toBeNull()
    expect(kindAllowed('/tour/tokyo', 'QUESTION')).toBe(true)
    expect(kindAllowed('/tour/tokyo', 'EXPERIENCE')).toBe(true)
    expect(kindAllowed('/tour/tokyo', 'COMMENT')).toBe(false)
    expect(kindAllowed('/tin-tuc/bai-viet', 'EXPERIENCE')).toBe(false)
    expect(kindAllowed('/tin-tuc/bai-viet', 'COMMENT')).toBe(true)
  })

  it('accepts a normal question', () => {
    expect(checkComment(ok)).toEqual({ ok: true, spam: false })
    expect(checkComment({ ...ok, authorEmail: 'lan@example.com' })).toEqual({ ok: true, spam: false })
  })

  it('rejects links, phone numbers, ID numbers and emails in the text', () => {
    expect(checkComment({ ...ok, body: 'Xem thêm tại https://abc.xyz nhé' }).ok).toBe(false)
    expect(checkComment({ ...ok, body: 'Ghé www.example.com' }).ok).toBe(false)
    expect(checkComment({ ...ok, body: 'Gọi em 0912 345 678 nhé' })).toMatchObject({ ok: false, field: 'body' })
    expect(checkComment({ ...ok, body: 'CCCD của tôi 031203004567' }).ok).toBe(false)
    expect(checkComment({ ...ok, body: 'Email tôi lan@gmail.com' }).ok).toBe(false)
    // Prices and dates are fine.
    expect(checkComment({ ...ok, body: 'Giá 12.990.000đ cho ngày 15/03/2027 còn chỗ không?' }).ok).toBe(true)
  })

  it('checks name and email', () => {
    expect(checkComment({ ...ok, authorName: 'A' })).toMatchObject({ ok: false, field: 'authorName' })
    expect(checkComment({ ...ok, authorName: 'shop.com' })).toMatchObject({ ok: false, field: 'authorName' })
    expect(checkComment({ ...ok, authorEmail: 'not-an-email' })).toMatchObject({ ok: false, field: 'authorEmail' })
    expect(checkComment({ ...ok, body: 'abc' })).toMatchObject({ ok: false, field: 'body' })
  })

  it('blocked words and character floods are kept as spam, not shown', () => {
    expect(checkComment({ ...ok, body: 'Nhà cái uy tín, cá cược thắng lớn' }, commentContentSeed.settings.blockedWords)).toEqual({ ok: true, spam: true })
    expect(checkComment({ ...ok, body: 'hayyyyyyyyyyyyyyy quá' })).toEqual({ ok: true, spam: true })
  })

  it('threads staff replies under their post, newest post first', () => {
    const row = (id: string, created: string, parent: string | null = null): PublicCommentRow => ({
      id, kind: 'QUESTION', parent_id: parent, author_name: parent ? 'Minh Việt Travel' : 'Khách', body: id, is_staff_reply: Boolean(parent), verified_booking: false, created_at: created,
    })
    const threads = buildThreads([row('b', '2026-12-02'), row('a', '2026-12-01'), row('r2', '2026-12-03', 'a'), row('r1', '2026-12-02', 'a'), row('orphan', '2026-12-04', 'zzz')])
    expect(threads.map((t) => t.id)).toEqual(['b', 'a'])
    expect(threads[1].replies.map((r) => r.id)).toEqual(['r1', 'r2'])
  })
})
