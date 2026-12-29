import { createHash } from 'node:crypto'
import { AwsClient } from 'aws4fetch'

/**
 * Cloudflare R2, spoken over its S3 API. Shared by the website
 * (lib/media/media-store.ts) and the copy tool (scripts/vps/r2/), which runs
 * with plain Node: hence .mjs. The buckets are locked; only the server holds
 * a key (~/shared/.env.production.local on the VPS).
 */

/** @typedef {{ accountId: string, accessKeyId: string, secretAccessKey: string, publicBucket: string, endpoint: string }} R2Config */

/**
 * `null` while the owner has not set the keys: everything then stays on Supabase.
 * @param {Record<string, string | undefined>} env
 * @returns {R2Config | null}
 */
export function r2Config(env = process.env) {
  const accountId = env.R2_ACCOUNT_ID?.trim() ?? ''
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim() ?? ''
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim() ?? ''
  const publicBucket = env.R2_PUBLIC_BUCKET?.trim() ?? ''
  if (!/^[a-f0-9]{32}$/i.test(accountId) || !accessKeyId || !secretAccessKey || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(publicBucket)) return null
  // R2_ENDPOINT: only for a rehearsal against a local S3 server.
  const endpoint = env.R2_ENDPOINT?.trim().replace(/\/+$/, '') || `https://${accountId}.r2.cloudflarestorage.com`
  return { accountId, accessKeyId, secretAccessKey, publicBucket, endpoint }
}

/** @param {Uint8Array} bytes */
export const sha256Hex = (bytes) => createHash('sha256').update(bytes).digest('hex')

/**
 * fetch() that gives up when no answer starts within `timeoutMs`. The body may
 * take longer: a visitor on a slow phone must still get the whole file.
 * @param {string} input
 * @param {RequestInit} init
 * @param {number} timeoutMs
 */
export async function fetchWithin(input, init, timeoutMs) {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(new Error(`no answer after ${timeoutMs} ms`)), timeoutMs)
  try {
    return await fetch(input, { ...init, cache: 'no-store', signal: abort.signal })
  } finally {
    clearTimeout(timer)
  }
}

/** The public bucket. Every method gives R2's own answer; callers decide what a 404 means. */
export class R2Bucket {
  /** @param {R2Config} config */
  constructor(config) {
    this.base = `${config.endpoint}/${config.publicBucket}`
    this.client = new AwsClient({ accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey, service: 's3', region: 'auto' })
  }

  /**
   * @param {string} url
   * @param {RequestInit} init
   * @param {number} timeoutMs
   */
  async send(url, init, timeoutMs) {
    const { headers } = await this.client.sign(url, init)
    // Not the signed Request itself: Next.js rebuilds a Request with its body as
    // a stream, without a length, and R2 refuses that (411 MissingContentLength).
    return fetchWithin(url, { method: init.method, headers, body: init.body }, timeoutMs)
  }

  /** @param {string} key */
  url(key) {
    return `${this.base}/${key.split('/').map(encodeURIComponent).join('/')}`
  }

  /**
   * @param {string} key
   * @param {{ headers?: Record<string, string>, timeoutMs?: number }} [options]
   */
  get(key, { headers = {}, timeoutMs = 30_000 } = {}) {
    return this.send(this.url(key), { method: 'GET', headers }, timeoutMs)
  }

  /** @param {string} key */
  head(key) {
    return this.send(this.url(key), { method: 'HEAD' }, 15_000)
  }

  /**
   * R2 recomputes the sha256 sent with the file and refuses a damaged upload.
   * The hash is also kept with the file, for later checks.
   * @param {string} key
   * @param {Uint8Array} bytes
   * @param {string} contentType
   */
  async put(key, bytes, contentType) {
    const hash = sha256Hex(bytes)
    const res = await this.send(
      this.url(key),
      {
        method: 'PUT',
        body: /** @type {BodyInit} */ (bytes),
        headers: { 'content-type': contentType, 'x-amz-content-sha256': hash, 'x-amz-meta-sha256': hash },
      },
      120_000,
    )
    if (!res.ok) throw new Error(`R2 không nhận tệp (HTTP ${res.status}${await errorCode(res)})`)
    return hash
  }

  /** @param {string} key */
  async delete(key) {
    const res = await this.send(this.url(key), { method: 'DELETE' }, 15_000)
    if (!res.ok && res.status !== 404) throw new Error(`R2 không xóa được tệp (HTTP ${res.status}${await errorCode(res)})`)
  }

  /** Every file in the bucket: name and size. */
  async list() {
    /** @type {{ name: string, size: number }[]} */
    const files = []
    let token = ''
    do {
      const query = new URLSearchParams({ 'list-type': '2', ...(token && { 'continuation-token': token }) })
      const res = await this.send(`${this.base}?${query}`, { method: 'GET' }, 30_000)
      if (!res.ok) throw new Error(`R2 không cho đọc danh sách (HTTP ${res.status}${await errorCode(res)})`)
      const xml = await res.text()
      for (const [, item] of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
        files.push({ name: unescapeXml(tag(item, 'Key')), size: Number(tag(item, 'Size')) })
      }
      token = tag(xml, 'IsTruncated') === 'true' ? unescapeXml(tag(xml, 'NextContinuationToken')) : ''
    } while (token)
    return files
  }
}

/** @param {string} xml @param {string} name */
const tag = (xml, name) => xml.match(new RegExp(`<${name}>([^<]*)</${name}>`))?.[1] ?? ''

/** @param {string} text */
const unescapeXml = (text) =>
  text.replace(/&(lt|gt|quot|apos|amp);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[/** @type {'lt'} */ (e)])

/** R2's short error name (AccessDenied, NoSuchBucket...); never the whole answer. @param {Response} res */
async function errorCode(res) {
  const code = tag(await res.text().catch(() => ''), 'Code')
  return code ? `, ${code}` : ''
}
