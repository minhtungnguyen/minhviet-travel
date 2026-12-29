import 'server-only'
import sharp from 'sharp'
import { SITE_URL } from '@/constants/seo'
import { resolveShareImageUrl } from '@/lib/share-kit/image-source'
import { isPostCode } from '@/lib/share-kit/post-code'

/**
 * Posts one approved text to our own Facebook Page (Graph API), when a person
 * presses "Đăng lên Fanpage" in Telegram. Never called by a schedule.
 *
 * Env, on the VPS only (scripts/vps/noi-fanpage.mjs writes them):
 *   FACEBOOK_PAGE_ID, FACEBOOK_PAGE_ACCESS_TOKEN. Missing = the button is hidden.
 *
 * A post is never sent twice: the Page itself is asked first whether it
 * already has it. Like looking at the notice board before pinning a notice,
 * instead of trusting a memory of having pinned it.
 */

// Same version in scripts/vps/noi-fanpage.mjs (a test keeps them equal).
export const GRAPH = 'https://graph.facebook.com/v27.0'
const READ_MS = 10_000
const POST_MS = 40_000
const MAX_IMAGE_BYTES = 15 * 1024 * 1024
/** How far back the Page is searched for the same post. */
const LOOK_BACK = 50

export type FacebookPageConfig = { pageId: string; token: string }

export function facebookPageConfig(env: Record<string, string | undefined> = process.env): FacebookPageConfig | null {
  const pageId = env.FACEBOOK_PAGE_ID?.trim() ?? ''
  const token = env.FACEBOOK_PAGE_ACCESS_TOKEN?.trim() ?? ''
  return /^\d{5,30}$/.test(pageId) && token ? { pageId, token } : null
}

/**
 * key     = the Page's key is dead or lacks a right: someone must reconnect.
 * refused = Facebook said no to this post; nothing was posted.
 * unclear = no answer; the post may or may not be up.
 */
export class FacebookPageError extends Error {
  constructor(
    public readonly kind: 'key' | 'refused' | 'unclear',
    message: string,
  ) {
    super(message)
    this.name = 'FacebookPageError'
  }
}

async function graph(config: FacebookPageConfig, path: string, init: { method?: 'POST'; body?: FormData } = {}): Promise<Record<string, unknown>> {
  let res: Response
  let json: Record<string, unknown> | null
  try {
    // The key travels in a header, so it is in no URL and no log.
    res = await fetch(`${GRAPH}/${path}`, { ...init, headers: { authorization: `Bearer ${config.token}` }, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(init.method ? POST_MS : READ_MS) })
    json = (await res.json().catch(() => null)) as Record<string, unknown> | null
  } catch (e) {
    throw new FacebookPageError('unclear', e instanceof Error ? e.name : 'network')
  }
  const error = json?.error as { code?: number; message?: string } | undefined
  if (res.ok && json && !error) return json
  const code = Number(error?.code ?? 0)
  const detail = `${res.status}/${code} ${String(error?.message ?? '').replaceAll(config.token, '***')}`.trim().slice(0, 300)
  if (code === 190 || code === 102 || code === 10 || (code >= 200 && code <= 299)) throw new FacebookPageError('key', detail)
  // 1 and 2 are Facebook's own faults: the post may still have gone through.
  if (!error || res.status >= 500 || code === 1 || code === 2) throw new FacebookPageError('unclear', detail)
  throw new FacebookPageError('refused', detail)
}

const plain = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim()

type PagePost = { id?: string; message?: string; permalink_url?: string }

/** The post on the Page that is this one: same words, or the same post code. */
export function findSamePost(posts: PagePost[], text: string, postCode: string): PagePost | null {
  const code = isPostCode(postCode) ? new RegExp(`(?<![\\p{L}\\p{N}])${postCode}(?![\\p{L}\\p{N}])`, 'u') : null
  return posts.find((p) => p.id && p.message && (plain(p.message) === plain(text) || code?.test(p.message))) ?? null
}

/** Our cover as a JPEG, whole (it carries words a crop would cut); null = post with the link preview instead. */
async function coverJpeg(src: string): Promise<Blob | null> {
  const url = resolveShareImageUrl(src, SITE_URL)
  if (!url) return null
  try {
    const res = await fetch(url, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(READ_MS) })
    if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('image/') || Number(res.headers.get('content-length') ?? 0) > MAX_IMAGE_BYTES) return null
    const input = Buffer.from(await res.arrayBuffer())
    if (input.byteLength > MAX_IMAGE_BYTES) return null
    const jpeg = await sharp(input, { limitInputPixels: 80_000_000 }).rotate().resize(2048, 2048, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer()
    return new Blob([new Uint8Array(jpeg)], { type: 'image/jpeg' })
  } catch {
    return null
  }
}

const postUrl = (v: unknown, id: string) => (typeof v === 'string' && /^https:\/\/(www\.|m\.)?facebook\.com\//.test(v) && v.length <= 600 ? v : `https://www.facebook.com/${id}`)

export type PagePostInput = { text: string; link: string; imageSrc: string; postCode: string }
export type PagePostResult = { url: string; already: boolean; withPhoto: boolean }

/** Throws FacebookPageError. Safe to call again after any failure. */
export async function postToFacebookPage(config: FacebookPageConfig, input: PagePostInput): Promise<PagePostResult> {
  const recent = await graph(config, `${config.pageId}/published_posts?fields=id,message,permalink_url&limit=${LOOK_BACK}`)
  // No list means no way to know: do not post blind.
  if (!Array.isArray(recent.data)) throw new FacebookPageError('refused', 'no post list')
  const same = findSamePost(recent.data as PagePost[], input.text, input.postCode)
  if (same) return { url: postUrl(same.permalink_url, same.id!), already: true, withPhoto: true }

  const photo = await coverJpeg(input.imageSrc)
  const body = new FormData()
  if (photo) {
    body.set('caption', input.text)
    body.set('source', photo, 'anh.jpg')
  } else {
    body.set('message', input.text)
    if (input.link) body.set('link', input.link)
  }
  const made = await graph(config, `${config.pageId}/${photo ? 'photos' : 'feed'}`, { method: 'POST', body })
  const id = String(made.post_id ?? made.id ?? '')
  if (!/^\d+(_\d+)?$/.test(id)) throw new FacebookPageError('unclear', 'no post id')
  // Only for a nicer link: the post is up whatever happens here.
  const link = await graph(config, `${id}?fields=permalink_url`).catch(() => null)
  return { url: postUrl(link?.permalink_url, id), already: false, withPhoto: Boolean(photo) }
}
