import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/kho-anh/[...path]/route'
import { publicMediaUrl, readLibraryFile, storesOnR2 } from '@/lib/media/media-store'

vi.mock('server-only', () => ({}))

const KEYS = { R2_ACCOUNT_ID: 'a'.repeat(32), R2_ACCESS_KEY_ID: 'id', R2_SECRET_ACCESS_KEY: 'secret', R2_PUBLIC_BUCKET: 'anh' }
const setKeys = () => Object.entries(KEYS).forEach(([k, v]) => vi.stubEnv(k, v))

type Answer = () => Response | Promise<Response>
let r2: Answer
let supabase: Answer
const asked: string[] = []

beforeEach(() => {
  asked.length = 0
  for (const name of [...Object.keys(KEYS), 'MEDIA_STORE', 'R2_ENDPOINT']) vi.stubEnv(name, '')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co')
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.stubGlobal('fetch', async (input: Request | string) => {
    const url = typeof input === 'string' ? input : input.url
    const place = url.includes('r2.cloudflarestorage.com') ? 'r2' : 'supabase'
    asked.push(place)
    return place === 'r2' ? r2() : supabase()
  })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const file = (body: string, type = 'image/webp', status = 200): Answer => () => new Response(body, { status, headers: { 'content-type': type } })
const none = (status: number): Answer => () => new Response('', { status })
const open = (path: string) => GET(new Request('https://x.test/kho-anh/' + path), { params: Promise.resolve({ path: path.split('/') }) })

describe('publicMediaUrl', () => {
  it('changes only when both the keys and the switch are set', () => {
    const old = 'https://abc.supabase.co/storage/v1/object/public/media-public/a.webp'
    expect(publicMediaUrl('a.webp')).toBe(old)
    vi.stubEnv('MEDIA_STORE', 'r2')
    expect(storesOnR2()).toBe(false)
    expect(publicMediaUrl('a.webp')).toBe(old)
    setKeys()
    expect(publicMediaUrl('a.webp')).toBe('/kho-anh/a.webp')
    vi.stubEnv('MEDIA_STORE', '')
    expect(publicMediaUrl('a.webp')).toBe(old)
  })
})

describe('GET /kho-anh/', () => {
  it('without keys reads Supabase only', async () => {
    supabase = file('cu')
    const res = await open('a.webp')
    expect(await res.text()).toBe('cu')
    expect(res.headers.get('cache-control')).toContain('immutable')
    expect(asked).toEqual(['supabase'])
  })

  it('reads R2 first and does not touch Supabase', async () => {
    setKeys()
    r2 = file('moi')
    expect(await (await open('a.webp')).text()).toBe('moi')
    expect(asked).toEqual(['r2'])
  })

  it.each([
    ['not copied yet', none(404)],
    ['wrong key', none(403)],
    ['unreachable', () => Promise.reject(new Error('network'))],
  ])('falls back to Supabase: %s', async (_, answer) => {
    setKeys()
    r2 = answer
    supabase = file('cu')
    expect(await (await open('a.webp')).text()).toBe('cu')
  })

  it('404 only when both places say the file does not exist', async () => {
    setKeys()
    supabase = none(400)
    r2 = none(404)
    expect((await open('a.webp')).status).toBe(404)
    // R2 down, or Supabase restricted (402): the photo may exist, so nobody may cache "missing".
    r2 = none(500)
    expect((await open('a.webp')).status).toBe(502)
    r2 = none(404)
    supabase = none(402)
    const res = await open('a.webp')
    expect([res.status, res.headers.get('cache-control')]).toEqual([502, 'no-store'])
  })

  it('never asks for an unsafe path', async () => {
    expect((await open('../.env')).status).toBe(404)
    expect(asked).toEqual([])
  })

  it('never serves a page or script on our own domain', async () => {
    supabase = file('<script>', 'text/html')
    const html = await open('a.html')
    expect(html.headers.get('content-type')).toBe('application/octet-stream')
    expect(html.headers.get('content-disposition')).toBe('attachment')
    supabase = file('<svg/>', 'image/svg+xml')
    const svg = await open('a.svg')
    expect([svg.headers.get('content-type'), svg.headers.get('content-disposition')]).toEqual(['image/svg+xml', 'attachment'])
  })
})

describe('readLibraryFile', () => {
  it('reads our photos within the size limit, nothing else', async () => {
    supabase = file('12345')
    expect((await readLibraryFile('/kho-anh/a.webp', 5))?.toString()).toBe('12345')
    expect(await readLibraryFile('/kho-anh/a.webp', 4)).toBeNull()
    asked.length = 0
    expect(await readLibraryFile('https://evil.example/a.webp', 5)).toBeNull()
    expect(asked).toEqual([])
  })
})
