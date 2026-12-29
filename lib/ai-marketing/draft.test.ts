import { describe, expect, it } from 'vitest'
import { articleBodySchema } from '@/modules/content/schemas/content.schema'
import {
  aiNewsDraftSchema,
  dateInUrl,
  dateOfPageAge,
  freshnessChecks,
  withSourceDates,
  buildArticleBody,
  categoryFor,
  ctaPath,
  findBannedPhrases,
  hasBlockingCheck,
  pickTopics,
  planTopics,
  readDraftAnswer,
  runDraftChecks,
  urlKey,
  vietnamWeekStart,
  type AiNewsDraft,
  type CheckContext,
} from '@/lib/ai-marketing/draft'
import { NEWS_SYSTEM_PROMPT, newsUserMessage } from '@/lib/ai-marketing/prompt'
import { aiAssistantContentSchema, aiAssistantContentSeed } from '@/lib/ai-marketing/assistant-content'

const para = (n: number) => Array.from({ length: n }, (_, i) => `từ${i}`).join(' ')

function draft(over: Partial<AiNewsDraft> = {}): AiNewsDraft {
  return {
    status: 'ok',
    reason: null,
    scope: 'international',
    title: 'Nhật Bản mở rộng thị thực điện tử cho khách Việt Nam',
    excerpt: 'Từ tháng 1/2027 khách Việt Nam có thể xin thị thực điện tử ngắn hạn.',
    sections: [
      { heading: 'Điểm mới', paragraphs: [para(150)] },
      { heading: 'Ai được áp dụng', paragraphs: [para(150)] },
    ],
    tips: ['Chuẩn bị hộ chiếu còn hạn ít nhất 6 tháng.'],
    sources: [{ url: 'https://www.vn.emb-japan.go.jp/itpr_vi/visa.html', title: 'Thông báo thị thực', publisher: 'Đại sứ quán Nhật Bản', publishedOn: '2026-12-15', usedFor: 'Ngày áp dụng' }],
    social: { facebook: 'Tin vui cho khách đi Nhật.', zalo: 'Nhật Bản mở rộng visa điện tử.', tiktok: 'Đi Nhật dễ hơn rồi!', google_business: 'Cập nhật thị thực Nhật Bản.' },
    hashtags: ['#VisaNhatBan'],
    ...over,
  }
}

const ctx: CheckContext = {
  sources: [
    { domain: 'vn.emb-japan.go.jp', tier: 'official' },
    { domain: 'vnexpress.net', tier: 'news' },
  ],
  seenUrls: ['https://vn.emb-japan.go.jp/itpr_vi/visa.html/'],
  bannedPhrases: aiAssistantContentSeed.writing.bannedPhrases,
  recentUrls: [],
  today: '2026-12-22',
  newsMaxAgeDays: 10,
}

describe('answer format', () => {
  it('accepts a full draft and a no-news answer', () => {
    expect(aiNewsDraftSchema.safeParse(draft()).success).toBe(true)
    expect(aiNewsDraftSchema.safeParse(draft({ status: 'no_news', reason: 'Không có tin mới', title: '', excerpt: '', sections: [], tips: [], sources: [] })).success).toBe(true)
  })
  it('turns into a JSON schema for the system prompt', () => {
    expect(NEWS_SYSTEM_PROMPT).toContain('"sections"')
  })
})

describe('code checks', () => {
  it('passes a clean draft (the URL check ignores www. and a trailing slash)', () => {
    const checks = runDraftChecks(draft(), ctx)
    expect(hasBlockingCheck(checks)).toBe(false)
  })
  it('blocks a source outside the approved list', () => {
    const checks = runDraftChecks(draft({ sources: [{ url: 'https://other-agency.vn/tin', title: 'x', publisher: 'x', publishedOn: null, usedFor: null }] }), { ...ctx, seenUrls: ['https://other-agency.vn/tin'] })
    expect(checks.map((c) => c.code)).toContain('source_not_allowed')
  })
  it('blocks a source the tools never returned (invented link)', () => {
    const checks = runDraftChecks(draft(), { ...ctx, seenUrls: [] })
    expect(checks.find((c) => c.code === 'source_not_read')?.level).toBe('error')
  })
  it('finds banned words whatever the case or accents, but not inside other words', () => {
    expect(findBannedPhrases(['Khách sạn CAO CẤP ven biển'], ['cao cấp'])).toEqual(['cao cấp'])
    expect(findBannedPhrases(['Khach san cao cap'], ['cao cấp'])).toEqual(['cao cấp'])
    expect(findBannedPhrases(['Đường cao tốc cấp mới'], ['cao cấp'])).toEqual([])
    const checks = runDraftChecks(draft({ title: 'Đơn vị hàng đầu về visa Nhật' }), ctx)
    expect(checks.find((c) => c.code === 'banned_word')?.message).toContain('hàng đầu')
  })
  it('blocks "N năm kinh nghiệm" and warns on money amounts', () => {
    const codes = runDraftChecks(draft({ excerpt: 'Với 10 năm kinh nghiệm, phí visa là 650.000đ.' }), ctx).map((c) => c.code)
    expect(codes).toContain('years_count')
    expect(codes).toContain('price')
  })
  it('flags short drafts, news-only sources, links in social posts and reused pages', () => {
    const codes = runDraftChecks(
      draft({
        sections: [{ heading: 'A', paragraphs: ['ngắn'] }],
        sources: [{ url: 'https://vnexpress.net/a', title: 'a', publisher: 'VnExpress', publishedOn: '2026-08-01', usedFor: null }],
        social: { facebook: 'Xem https://x.vn', zalo: 'a', tiktok: 'b', google_business: 'c' },
      }),
      { ...ctx, seenUrls: ['https://vnexpress.net/a'], recentUrls: ['https://www.vnexpress.net/a?utm_source=x'] },
    ).map((c) => c.code)
    expect(codes).toEqual(expect.arrayContaining(['too_short', 'news_only', 'social_link', 'source_reused', 'old_news']))
  })
  it('compares URLs without scheme, www., trailing slash or utm tags', () => {
    expect(urlKey('https://www.A.vn/x/?utm_source=f&id=2')).toBe(urlKey('http://a.vn/x?id=2'))
  })
})

describe('news window (owner 29/12/2026)', () => {
  const src = (url: string, publishedOn: string | null) => ({ url, title: 't', publisher: 'p', publishedOn, usedFor: null })
  const official = 'https://vn.emb-japan.go.jp/a'
  const errors = (...sources: ReturnType<typeof src>[]) => freshnessChecks(draft({ sources }), ctx).filter((c) => c.level === 'error').map((c) => c.code)

  it('follows the window of the topic', () => {
    const d = draft({ sources: [src('https://vnexpress.net/a', '2026-12-18')] })
    expect(freshnessChecks(d, { ...ctx, newsMaxAgeDays: 3 }).map((c) => c.code)).toEqual(['old_news', 'no_recent_source'])
    expect(freshnessChecks(d, ctx)).toEqual([])
  })

  it('accepts day 10 and refuses day 11', () => {
    expect(errors(src('https://vnexpress.net/a', '2026-12-12'))).toEqual([])
    expect(errors(src('https://vnexpress.net/a', '2026-12-11'))).toEqual(['old_news', 'no_recent_source'])
  })
  it('refuses an old newspaper page even next to a recent one, but lets an old official page back it up', () => {
    expect(errors(src('https://vnexpress.net/a', '2026-12-20'), src('https://vnexpress.net/b', '2026-12-01'))).toEqual(['old_news'])
    expect(errors(src('https://vnexpress.net/a', '2026-12-20'), src(official, '2026-08-20'))).toEqual([])
    expect(errors(src(official, '2026-08-20'))).toEqual(['no_recent_source'])
  })
  it('refuses a story whose sources carry no date, or a date in the future', () => {
    expect(errors(src('https://vnexpress.net/a', null))).toEqual(['no_recent_source'])
    expect(errors(src('https://vnexpress.net/a', '2027-01-05'))).toEqual(['no_recent_source'])
  })
  it('reads the day from the address and from the search result', () => {
    expect(dateInUrl('https://dantri.com.vn/du-lich/khach-viet-di-trung-quoc-20261110101926081.htm')).toBe('2026-11-10')
    expect(dateInUrl('https://tuoitre.vn/vietjet-mo-ban-ve-tet-2027-voi-gia-tu-0-dong-10026120311522834.htm')).toBe('2026-12-03')
    expect(dateInUrl('https://thanhnien.vn/don-nam-moi-2027-o-mang-den-18526121516291291.htm')).toBe('2026-12-15')
    expect(dateInUrl('https://baochinhphu.vn/trung-quoc-mien-thi-thuc-102260820155626636.htm')).toBe('2026-08-20')
    expect(dateInUrl('https://vnexpress.net/bai-viet-4839201.html')).toBeNull()
    expect(dateInUrl('https://tuoitre.vn/bai-viet-20261399093012345.htm')).toBeNull()
    expect(dateOfPageAge('December 10, 2026', '2026-12-22')).toBe('2026-12-10')
    expect(dateOfPageAge('3 days ago', '2026-12-22')).toBe('2026-12-19')
    expect(dateOfPageAge('unknown', '2026-12-22')).toBeNull()
  })
  it('trusts the address over the day Claude noted, and fills a missing day', () => {
    const d = withSourceDates(draft({ sources: [src('https://dantri.com.vn/a-20261101093012345.htm', '2026-12-20'), src('https://www.vnexpress.net/b', null)] }), { 'https://vnexpress.net/b': { pageAge: 'December 21, 2026' } }, '2026-12-22')
    expect(d.sources.map((x) => x.publishedOn)).toEqual(['2026-11-01', '2026-12-21'])
  })
  it('tells Claude the exact dates', () => {
    const text = newsUserMessage({ today: '2026-12-22', topic: { title: 'T', brief: '', productArea: 'visa' }, sources: [], recentUrls: [], styleNote: '', newsMaxAgeDays: 10 })
    expect(text).toContain('từ 2026-12-12 đến 2026-12-22')
    expect(NEWS_SYSTEM_PROMPT).not.toContain('30 ngày')
  })
})

describe('article body', () => {
  it('is a valid Tin tức body with tips, call-to-action, sources and the closing note', () => {
    const body = buildArticleBody(draft(), {
      linkPath: '/visa',
      today: '2026-12-22',
      disclaimer: aiAssistantContentSeed.writing.disclaimer,
      cta: { title: 'Cần tư vấn?', description: '', label: 'Xem dịch vụ' },
      domainOf: () => 'vn.emb-japan.go.jp',
    })
    expect(articleBodySchema.safeParse(body).success).toBe(true)
    expect(body.find((b) => b.type === 'cta')).toMatchObject({ href: '/visa' })
    const sources = body.filter((b) => b.type === 'list').at(-1)
    expect(sources).toMatchObject({ ordered: true, items: ['Thông báo thị thực (Đại sứ quán Nhật Bản, vn.emb-japan.go.jp, 15/12/2026)'] })
    expect(body.at(-1)).toMatchObject({ type: 'callout', text: expect.stringContaining('22/12/2026') })
  })
  it('maps product areas to the live Tin tức categories', () => {
    expect(categoryFor('visa', 'international')).toEqual({ category: 'visa', serviceTopic: 'visa' })
    expect(categoryFor('group_tour', 'domestic').category).toBe('du-lich-viet-nam')
    expect(categoryFor('hai_phong', 'domestic', 'hai-phong-foodtour')).toEqual({ category: 'hai-phong-foodtour', serviceTopic: 'tour' })
    expect(categoryFor('hai_phong', 'domestic', null).category).toBe('du-lich-viet-nam')
    expect(categoryFor('visa', 'domestic', 'check-in-cat-ba').category).toBe('visa')
    expect(categoryFor('general', 'international')).toEqual({ category: 'du-lich-quoc-te', serviceTopic: null })
  })
})

describe('daily topic pick', () => {
  const topics = [
    { id: 'a', postsPerWeek: 4, sortOrder: 1, isActive: true },
    { id: 'b', postsPerWeek: 2, sortOrder: 2, isActive: true },
    { id: 'c', postsPerWeek: 1, sortOrder: 3, isActive: true },
    { id: 'd', postsPerWeek: 3, sortOrder: 4, isActive: false },
  ]
  it('takes the topics furthest behind their weekly target, never a paused or full one', () => {
    expect(pickTopics(topics, { a: 2, b: 0, c: 1 }, 3).map((t) => t.id)).toEqual(['b', 'a'])
    expect(pickTopics(topics, {}, 2).map((t) => t.id)).toEqual(['a', 'b'])
  })
  it('a topic without news keeps its target but waits behind topics tried less', () => {
    const t = (id: string, sortOrder: number) => ({ id, postsPerWeek: 1, sortOrder, isActive: true })
    expect(pickTopics([t('a', 1), t('b', 2)], {}, 2, { a: 1 }).map((x) => x.id)).toEqual(['b', 'a'])
  })
  describe('planTopics', () => {
    const topics = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id, i) => ({ id, postsPerWeek: 1, sortOrder: i, isActive: true }))
    const run = (topicId: string, status: string, over = {}) => ({ topicId, automatic: true, day: '2026-12-29', status, hasArticle: status === 'ready', ...over })
    const plan = (runs: ReturnType<typeof run>[], replacing?: number) => planTopics({ topics, runs, today: '2026-12-29', draftsPerDay: 3, replacing })
    const ids = (p: ReturnType<typeof plan>) => p.topics.map((x) => x.id)

    it('two topics without news are replaced by two others (the morning of 29/12/2026)', () => {
      expect(ids(plan([]))).toEqual(['a', 'b', 'c'])
      expect(ids(plan([run('a', 'done'), run('b', 'done'), run('c', 'ready')], 2))).toEqual(['d', 'e'])
    })
    it('stops at three drafts, and after six searches', () => {
      expect(plan([run('a', 'ready'), run('b', 'ready'), run('c', 'processing')])).toMatchObject({ topics: [], skipped: 'Hôm nay đã soạn đủ số bài.' })
      expect(plan(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => run(id, 'done')), 1).skipped).toContain('đã tìm 6 chủ đề')
    })
    it('a failure is not replaced in the same run, and is retried by the later call', () => {
      const runs = [run('a', 'failed'), run('b', 'done'), run('c', 'ready')]
      expect(ids(plan(runs, 1))).toEqual(['d'])
      expect(ids(plan(runs))).toEqual(['a', 'd'])
    })
    it('no news earlier in the week does not use up the weekly target; a draft does', () => {
      const monday = { day: '2026-12-28' }
      expect(ids(planTopics({ topics: topics.slice(0, 2), runs: [run('a', 'done', monday), run('b', 'ready', monday)], today: '2026-12-29', draftsPerDay: 3 }) as ReturnType<typeof plan>)).toEqual(['a'])
    })
  })
  it('starts the week on Monday 00:00 in Việt Nam', () => {
    // Tuesday 22/12/2026 06:00 VN; the week began Monday 21/12 00:00 VN = 20/12 17:00 UTC
    expect(vietnamWeekStart(new Date('2026-12-21T23:00:00Z'))).toBe('2026-12-20T17:00:00.000Z')
    expect(vietnamWeekStart(new Date('2026-12-27T12:00:00Z'))).toBe('2026-12-20T17:00:00.000Z')
  })
})

describe('prompt and CMS settings', () => {
  it('lists sources by group and the house rules', () => {
    const text = newsUserMessage({
      today: '2026-12-22',
      topic: { title: 'Visa Nhật', brief: 'Tập trung thị thực điện tử', productArea: 'visa' },
      sources: [{ domain: 'vn.emb-japan.go.jp', name: 'ĐSQ Nhật', tier: 'official' }],
      newsMaxAgeDays: 3,
      recentUrls: [],
      styleNote: 'Viết ngắn.',
    })
    expect(text).toContain('Nguồn nhóm A (chính thức):\n- vn.emb-japan.go.jp')
    expect(text).toContain('Nguồn nhóm B (báo, tin tức):\n- (không có)')
    expect(text).toContain('Viết ngắn.')
  })
  it('ships with auto-run OFF and 3 drafts a day', () => {
    const seed = aiAssistantContentSchema.parse(aiAssistantContentSeed)
    expect(seed.run).toEqual({ autoRun: false, draftsPerDay: 3 })
  })
})

describe('first live run (22/12/2026)', () => {
  it('accepts a no-news answer full of nulls', () => {
    const r = readDraftAnswer({ status: 'no_news', reason: 'Không có tin mới', scope: null, place: null, title: null, excerpt: null, sections: null, tips: null, sources: null, social: null, hashtags: null })
    expect('draft' in r && r.draft.status).toBe('no_news')
  })
  it('tidies harmless slips but never cuts what visitors read', () => {
    const src = draft().sources[0]
    const ok = readDraftAnswer({ ...draft(), sources: [{ ...src, publishedOn: '2026-12-10T08:00:00+07:00', usedFor: 'x'.repeat(900) }], hashtags: Array(10).fill('#DuLich'), social: { ...draft().social, tiktok: null } })
    expect('draft' in ok && ok.draft.sources[0].publishedOn).toBe('2026-12-10')
    const long = readDraftAnswer({ ...draft(), title: 'a'.repeat(130) })
    expect('problems' in long && long.problems).toContain('title')
    expect('problems' in readDraftAnswer(undefined)).toBe(true)
  })
  it('blocks a note meant for the editors', () => {
    const d = draft()
    d.sections[1].paragraphs.push('Khách nên đặt sớm. Tour ghép đang mở bán đến khu vực này (nếu có) sẽ được biên tập viên gắn kèm ở cuối bài.')
    const found = runDraftChecks(d, ctx).find((c) => c.code === 'internal_note')
    expect(found?.level).toBe('error')
    expect(found?.message).not.toContain('Khách nên đặt sớm')
    expect(runDraftChecks(draft(), ctx).map((c) => c.code)).not.toContain('internal_note')
  })
  it('does not take visitor numbers for money', () => {
    const codes = (text: string) => runDraftChecks(draft({ excerpt: text }), ctx).map((c) => c.code)
    expect(codes('Đón hơn 5 triệu lượt khách, 2,3 triệu ghế.')).not.toContain('price')
    expect(codes('Vé từ 2 triệu mỗi khách.')).toContain('price')
    expect(codes('Phí 1,2 triệu đồng.')).toContain('price')
  })
  it('sends a domestic story to the domestic tours', () => {
    expect(ctaPath('/tour-ghep-quoc-te', 'domestic')).toBe('/tour-ghep-trong-nuoc')
    expect(ctaPath('/tour-ghep-quoc-te', 'international')).toBe('/tour-ghep-quoc-te')
    expect(ctaPath('/visa', 'domestic')).toBe('/visa')
    expect(ctaPath(null, 'domestic')).toBeNull()
  })
})
