import { beforeEach, describe, expect, it, vi } from 'vitest'
import sharp from 'sharp'

vi.mock('server-only', () => ({}))
import { facebookPageConfig, FacebookPageError, findSamePost, GRAPH, postToFacebookPage } from '@/lib/share-kit/facebook-page'
import { GRAPH as SCRIPT_GRAPH, keyProblems, pageIdOf, pasted, setEnv } from '@/scripts/vps/noi-fanpage.mjs'

const config = { pageId: '1234567', token: 'TEST-TOKEN' }
const input = { text: 'Nội dung\n\nNhắn mã HQ47', link: 'https://www.minhviettravel.com/tin-tuc/bai', imageSrc: '/bia.jpg', postCode: 'HQ47' }
let calls: { url: string; init: RequestInit }[] = []
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
let answers: Record<string, () => Promise<Response> | Response>

beforeEach(async () => {
  calls = []
  const png = await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#123456' } }).png().toBuffer()
  answers = {
    published_posts: () => json({ data: [] }),
    'bia.jpg': () => new Response(new Uint8Array(png), { headers: { 'content-type': 'image/png' } }),
    photos: () => json({ id: '9', post_id: '1234567_88' }),
    feed: () => json({ id: '1234567_89' }),
    permalink_url: () => json({ permalink_url: 'https://www.facebook.com/minhviet/posts/88' }),
  }
  vi.stubGlobal('fetch', async (url: string | URL, init: RequestInit = {}) => {
    calls.push({ url: String(url), init })
    const key = Object.keys(answers).find((k) => String(url).includes(k))
    if (!key) throw new Error(`unexpected ${url}`)
    return answers[key]()
  })
})
const posts = () => calls.filter((c) => c.init.method === 'POST')
const failure = () => postToFacebookPage(config, input).then(() => null, (e: FacebookPageError) => e)

describe('cấu hình', () => {
  it('needs both values', () => {
    expect(facebookPageConfig({})).toBeNull()
    expect(facebookPageConfig({ FACEBOOK_PAGE_ID: '1234567' })).toBeNull()
    expect(facebookPageConfig({ FACEBOOK_PAGE_ID: '1234567/x', FACEBOOK_PAGE_ACCESS_TOKEN: 't' })).toBeNull()
    expect(facebookPageConfig({ FACEBOOK_PAGE_ID: ' 1234567 ', FACEBOOK_PAGE_ACCESS_TOKEN: 't' })).toEqual({ pageId: '1234567', token: 't' })
  })
})

describe('đăng', () => {
  it('sends the whole cover with the words, key only in the header', async () => {
    expect(await postToFacebookPage(config, input)).toEqual({ url: 'https://www.facebook.com/minhviet/posts/88', already: false, withPhoto: true })
    expect(posts().map((c) => c.url)).toEqual([`${GRAPH}/1234567/photos`])
    const body = posts()[0].init.body as FormData
    expect(body.get('caption')).toBe(input.text)
    const meta = await sharp(Buffer.from(await (body.get('source') as Blob).arrayBuffer())).metadata()
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 1200, 630])
    expect(calls.map((c) => c.url).join()).not.toContain(config.token)
    // The key goes to Facebook only, never to the server the picture comes from.
    expect(JSON.stringify(calls.find((c) => c.url.includes('bia.jpg')))).not.toContain(config.token)
  })
  it('without a picture: words and link', async () => {
    answers['bia.jpg'] = () => new Response('', { status: 404 })
    expect((await postToFacebookPage(config, input)).withPhoto).toBe(false)
    expect(posts()[0].url).toMatch(/\/feed$/)
    expect((posts()[0].init.body as FormData).get('link')).toBe(input.link)
  })
  it('already on the Page: no second post', async () => {
    answers.published_posts = () => json({ data: [{ id: '1234567_5', message: 'Nội dung  \nNhắn mã HQ47', permalink_url: 'https://www.facebook.com/x/posts/5' }] })
    expect(await postToFacebookPage(config, input)).toMatchObject({ already: true, url: 'https://www.facebook.com/x/posts/5' })
    expect(posts()).toEqual([])
  })
  it('cannot read the Page: posts nothing', async () => {
    answers.published_posts = () => { throw new TypeError('network') }
    expect((await failure())?.kind).toBe('unclear')
    answers.published_posts = () => json({})
    expect((await failure())?.kind).toBe('refused')
    expect(posts()).toEqual([])
  })
  it('keeps the post when only its link cannot be read', async () => {
    answers.permalink_url = () => json({ error: { code: 1 } }, 500)
    answers.published_posts = () => json({ data: [] })
    expect((await postToFacebookPage(config, input)).url).toBe('https://www.facebook.com/1234567_88')
  })
  it.each([
    [190, 400, 'key'],
    [200, 403, 'key'],
    [368, 400, 'refused'],
    [2, 500, 'unclear'],
  ])('error %i is %s/%s', async (code, status, kind) => {
    answers.photos = () => json({ error: { code, message: 'bad TEST-TOKEN' } }, status)
    const e = await failure()
    expect(e?.kind).toBe(kind)
    expect(e?.message).not.toContain('TEST-TOKEN')
  })
})

describe('tìm bài trùng', () => {
  it('by words or by code, not by a longer code', () => {
    expect(findSamePost([{ id: '1', message: 'Bản cũ, mã HQ47.' }], 'Bản mới', 'HQ47')?.id).toBe('1')
    expect(findSamePost([{ id: '1', message: 'mã HQ471' }, { id: '2' }], 'Bản mới', 'HQ47')).toBeNull()
    expect(findSamePost([{ id: '1', message: 'Khác' }], 'Bản mới', '')).toBeNull()
  })
})

describe('lệnh nối Fanpage trên VPS', () => {
  it('uses the same Graph version', () => expect(SCRIPT_GRAPH).toBe(GRAPH))
  it('sets, replaces and removes its own lines only', () => {
    expect(setEnv('A=1\nFACEBOOK_PAGE_ID=1\nB=2', { FACEBOOK_PAGE_ID: '7' })).toBe('A=1\nB=2\nFACEBOOK_PAGE_ID=7\n')
    expect(setEnv('# x\nA=1\nFACEBOOK_PAGE_ID=1\n', { FACEBOOK_PAGE_ID: null })).toBe('# x\nA=1\n')
  })
  it('repairs a code pasted twice or with a line break', () => {
    expect(pasted(' EAAOabcdefg\n')).toBe('EAAOabcdefg')
    expect(pasted('EAAOabcdefgEAAOabcdefg')).toBe('EAAOabcdefg')
    expect(pasted('22')).toBe('22')
  })
  it('reads a Page ID from the number or a link', () => {
    expect(pageIdOf(' 100064812345678 ')).toBe('100064812345678')
    expect(pageIdOf('https://www.facebook.com/profile.php?id=100064812345678&sk=about')).toBe('100064812345678')
    expect(pageIdOf('https://www.facebook.com/minhviettravel')).toBe('')
    expect(pageIdOf('3')).toBe('')
  })
  it('refuses a key that will expire or cannot post', () => {
    const scopes = ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts']
    expect(keyProblems({ is_valid: true, expires_at: 0, scopes })).toEqual([])
    expect(keyProblems({ is_valid: false })).toHaveLength(1)
    expect(keyProblems({ is_valid: true, expires_at: 1_800_000_000, scopes: scopes.slice(1) })).toHaveLength(2)
  })
})
