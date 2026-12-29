import { describe, expect, it } from 'vitest'
import { bestBefore, dailyCallback, dailyIntro, dailyKeyboard, dailyMessage, lastWeek, parseDailyCallback, pickDaily, shareVersion, titleDates, weekReport, type DailyPost } from '@/lib/share-kit/daily-post'

/** 08:00 on Tuesday 29/12/2026 in Việt Nam. */
const NOW = new Date('2026-12-29T01:00:00Z')
const TODAY = '2026-12-29'
let n = 0
const post = (o: Partial<DailyPost> = {}): DailyPost => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  contentType: 'article',
  contentRef: 'bai',
  title: 'Bài thử',
  channel: 'facebook',
  caption: 'Nội dung',
  shareUrl: 'https://www.minhviettravel.com/tin-tuc/bai',
  imageUrl: '/anh.jpg',
  status: 'draft',
  postCode: 'HQ47',
  createdAt: '2026-12-26T00:00:00Z',
  scheduledAt: '',
  offeredAt: '',
  remindOn: '',
  fromNews: true,
  newestSource: '2026-12-25',
  maxAgeDays: 10,
  live: true,
  ...o,
})
const picked = (posts: DailyPost[], maxOpen = 3) => {
  const r = pickDaily(posts, NOW, maxOpen)
  return 'posts' in r ? { kind: r.kind, refs: r.posts.map((p) => `${p.contentRef}/${p.channel}`) } : { kind: r.kind, refs: [] }
}

describe('ngày trong tiêu đề', () => {
  it.each([
    ['Hải Phòng cuối tuần 26-27/12 có gì', '2026-12-26', '2026-12-27'],
    ['Lễ hội từ 1 đến 9/1/2027', '2027-01-01', '2027-01-09'],
    ['Vietjet mở bán (10-12/12/2026)', '2026-12-10', '2026-12-12'],
    ['Đón năm mới 1/1', '2027-01-01', '2027-01-01'],
    ['Nghỉ từ 28/12 đến 2/1', '2026-12-28', '2027-01-02'],
  ])('%s', (title, from, to) => expect(titleDates(title, '2026-12-22T00:00:00Z')).toEqual({ from, to }))
  it.each(['Hỗ trợ 24/7', 'Xu hướng du lịch 2027', 'Tour 45/13'])('không có ngày: %s', (t) => expect(titleDates(t, '2026-12-22T00:00:00Z')).toBeNull())
})

describe('hạn đăng', () => {
  it('news is good for its window, counted from the newest source', () => {
    expect(bestBefore(post({ newestSource: '2026-12-19' }), TODAY)).toBe('2026-12-29')
    expect(bestBefore(post({ newestSource: '2026-12-18' }), TODAY)).toBeNull()
    expect(bestBefore(post({ newestSource: null }), TODAY)).toBeNull()
  })
  it('an event story lives until the event ends, but comes back only when it is near', () => {
    expect(bestBefore(post({ title: 'Lễ hội 5/1/2027', newestSource: '2026-12-01' }), TODAY)).toBe('2027-01-05')
    expect(bestBefore(post({ title: 'Lễ hội 5/3/2027', newestSource: '2026-12-01' }), TODAY)).toBeNull()
    expect(bestBefore(post({ title: 'Cuối tuần 26-27/12' }), TODAY)).toBeNull()
  })
  it('advice has no age', () => expect(bestBefore(post({ fromNews: false, newestSource: null }), TODAY)).toBe('9999-12-31'))
})

describe('chọn bài', () => {
  it('sends one story on its three channels, never TikTok', () => {
    const posts = (['tiktok', 'google_business', 'zalo', 'facebook'] as const).map((channel) => post({ channel }))
    expect(picked(posts)).toEqual({ kind: 'new', refs: ['bai/facebook', 'bai/zalo', 'bai/google_business'] })
  })
  it('takes the story that runs out of time first, advice last', () => {
    expect(picked([post({ contentRef: 'tu-van', fromNews: false }), post({ contentRef: 'moi' }), post({ contentRef: 'sap-het', newestSource: '2026-12-20' })]).refs).toEqual(['sap-het/facebook'])
  })
  it('skips pages not on the web, channels already posted, closed posts and later dates', () => {
    expect(
      picked([
        post({ contentRef: 'a', live: false }),
        post({ contentRef: 'b' }),
        post({ contentRef: 'b', status: 'shared' }),
        post({ contentRef: 'c', status: 'archived' }),
        post({ contentRef: 'd', scheduledAt: '2026-12-31T01:00:00Z' }),
      ]),
    ).toEqual({ kind: 'empty', refs: [] })
  })
  it('brings "Để mai" back first, only the channel that was put off', () => {
    const old = { contentRef: 'cu', offeredAt: '2026-12-28T01:00:00Z' }
    expect(picked([post(), post({ ...old, remindOn: TODAY }), post({ ...old, channel: 'zalo' })])).toEqual({ kind: 'again', refs: ['cu/facebook'] })
    expect(picked([post(), post({ ...old, remindOn: '2026-12-30' })]).kind).toBe('new')
  })
  it('stops new stories while too many wait, and repeats the oldest', () => {
    const waiting = ['x', 'y', 'z'].map((contentRef, i) => post({ contentRef, offeredAt: `2026-12-2${6 + i}T01:00:00Z` }))
    expect(picked([post(), ...waiting])).toEqual({ kind: 'full', refs: ['x/facebook'] })
    expect(picked([post(), ...waiting], 4).refs).toEqual(['bai/facebook'])
    expect(picked(waiting, 4).refs).toEqual(['x/facebook'])
  })
  it('sends once a day', () => expect(picked([post(), post({ contentRef: 'x', offeredAt: '2026-12-28T17:30:00Z' })]).kind).toBe('sent_today'))
  it('does not send a second copy of a story as new', () => expect(picked([post(), post({ status: 'archived', offeredAt: '2026-12-27T01:00:00Z' })]).kind).toBe('empty'))
})

describe('tin Telegram', () => {
  const p = post({ title: 'Ăn <gì> & ở đâu' })
  it('escapes text and gives the link apart where captions are not clickable', () => {
    const ready = { caption: 'A & B <c>', shareUrl: 'https://x.vn/?a=1&b=2' }
    expect(dailyMessage(p, ready)).toContain('<pre>A &amp; B &lt;c&gt;</pre>')
    expect(dailyMessage(p, ready)).not.toContain('Tìm hiểu thêm')
    expect(dailyMessage({ ...p, channel: 'google_business' }, ready)).toContain('<code>https://x.vn/?a=1&amp;b=2</code>')
    expect(dailyMessage({ ...p, imageUrl: '' }, ready)).toContain('không kèm được ảnh')
  })
  it('stays under the Telegram limit', () => expect(dailyMessage(p, { caption: 'a'.repeat(5000), shareUrl: '' }).length).toBeLessThan(4096))
  it('buttons fit 64 bytes and read back', () => {
    const v = shareVersion(p)
    for (const drop of [false, true])
      for (const b of dailyKeyboard(p.id, v, 'https://x.vn', { confirmDrop: drop, fanpage: true }).inline_keyboard.flat()) if ('callback_data' in b) expect(Buffer.byteLength(b.callback_data!)).toBeLessThanOrEqual(64)
    expect(parseDailyCallback(dailyCallback('later', p.id, v))).toEqual({ action: 'later', id: p.id, version: v.slice(0, 10) })
    expect(parseDailyCallback(`am:p:${p.id}:${v.slice(0, 10)}`)).toBeNull()
  })
  it('intro names the channels', () => expect(dailyIntro({ kind: 'new', posts: [p], open: 0 })).toContain('Ăn &lt;gì&gt;'))
})

describe('báo cáo thứ Hai', () => {
  it('covers last week in Việt Nam time, on Monday only', () => {
    expect(lastWeek(NOW)).toBeNull()
    expect(lastWeek(new Date('2026-12-28T01:00:00Z'))).toEqual({ from: '2026-12-20T17:00:00.000Z', to: '2026-12-27T17:00:00.000Z' })
  })
  it('counts posts and customers', () => {
    const t = weekReport(['facebook', 'facebook', 'zalo'], 2, 5)
    expect(t).toContain('đã đăng 3 bài')
    expect(t).toContain('2 khách để lại thông tin, 5 lượt bấm')
    expect(weekReport([], 0, 0)).toContain('đã đăng 0 bài.')
  })
})
