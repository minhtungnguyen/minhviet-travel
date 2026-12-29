#!/usr/bin/env node
// Copies the public Media Library between Supabase and Cloudflare R2.
//   node --env-file=$HOME/shared/.env.production.local scripts/vps/r2/chep-anh.mjs <lệnh>
//     kiem-tra    writes, reads and deletes one small test file on R2
//     xem         counts what `chep` would copy (reads lists only)
//     chep        Supabase -> R2, each copy read back and compared
//     doi-chieu   re-reads every file on R2 and compares with Supabase's list
//     chep-nguoc  R2 -> Supabase, files uploaded after the switch (before going back)
// Never deletes or overwrites a photo: a copy that does not match is reported.
// Safe to stop and run again. Guide: docs/van-hanh/kho-anh-r2.md
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { R2Bucket, r2Config, sha256Hex } from '../../../lib/media/r2.mjs'

const BUCKET = 'media-public'
const LANES = 4

/** Supabase Storage with the service key. */
export class SupabaseBucket {
  /** @param {string} url @param {string} key */
  constructor(url, key) {
    this.base = `${url.replace(/\/+$/, '')}/storage/v1/object`
    this.headers = { authorization: `Bearer ${key}`, apikey: key }
  }

  /** Files of the bucket, folders included. @param {string} [prefix] @returns {Promise<{ name: string, size: number, type: string }[]>} */
  async list(prefix = '') {
    const files = []
    for (let offset = 0; ; offset += 1000) {
      const res = await fetch(`${this.base}/list/${BUCKET}`, {
        method: 'POST',
        headers: { ...this.headers, 'content-type': 'application/json' },
        body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }),
        signal: AbortSignal.timeout(60_000),
      })
      if (!res.ok) throw new Error(`Supabase không cho đọc danh sách (HTTP ${res.status})`)
      const page = await res.json()
      for (const item of page) {
        const name = prefix ? `${prefix}/${item.name}` : item.name
        if (item.id) files.push({ name, size: Number(item.metadata?.size), type: item.metadata?.mimetype || 'application/octet-stream' })
        else files.push(...(await this.list(name)))
      }
      if (page.length < 1000) return files
    }
  }

  /** @param {string} name */
  async read(name) {
    const res = await fetch(`${this.base}/${BUCKET}/${encodePath(name)}`, { headers: this.headers, signal: AbortSignal.timeout(120_000) })
    if (!res.ok) throw new Error(`Supabase không gửi tệp (HTTP ${res.status})`)
    return new Uint8Array(await res.arrayBuffer())
  }

  /** Refuses a name that already exists. @param {string} name @param {Uint8Array} bytes @param {string} type */
  async write(name, bytes, type) {
    const res = await fetch(`${this.base}/${BUCKET}/${encodePath(name)}`, {
      method: 'POST',
      headers: { ...this.headers, 'content-type': type, 'cache-control': 'max-age=31536000' },
      body: /** @type {BodyInit} */ (bytes),
      signal: AbortSignal.timeout(120_000),
    })
    if (!res.ok) throw new Error(`Supabase không nhận tệp (HTTP ${res.status})`)
  }
}

/** @param {string} name */
const encodePath = (name) => name.split('/').map(encodeURIComponent).join('/')

/** @template T @param {T[]} items @param {(item: T) => Promise<void>} work */
async function inLanes(items, work) {
  let next = 0
  await Promise.all(Array.from({ length: LANES }, async () => {
    while (next < items.length) await work(items[next++])
  }))
}

/** @param {R2Bucket} r2 @param {string} name */
async function readR2(r2, name) {
  const res = await r2.get(name, { timeoutMs: 60_000 })
  if (!res.ok) throw new Error(`R2 không gửi tệp (HTTP ${res.status})`)
  return { bytes: new Uint8Array(await res.arrayBuffer()), type: res.headers.get('content-type') || 'application/octet-stream', hash: res.headers.get('x-amz-meta-sha256') }
}

/** @typedef {{ done: number, bytes: number, already: number, failed: { name: string, reason: string }[] }} Report */

/**
 * Copies what R2 does not have yet. With `write` false, only counts.
 * @param {SupabaseBucket} from @param {R2Bucket} to @param {{ write: boolean }} options @returns {Promise<Report>}
 */
export async function copyToR2(from, to, { write }) {
  const [files, there] = await Promise.all([from.list(), to.list()])
  const sizes = new Map(there.map((f) => [f.name, f.size]))
  /** @type {Report} */
  const report = { done: 0, bytes: 0, already: 0, failed: [] }
  await inLanes(files, async ({ name, size, type }) => {
    const existing = sizes.get(name)
    if (existing !== undefined) {
      if (existing === size) report.already++
      else report.failed.push({ name, reason: `đã có trên R2 nhưng khác dung lượng (${existing} và ${size})` })
      return
    }
    try {
      if (write) {
        const bytes = await from.read(name)
        if (bytes.length !== size) throw new Error(`tải về ${bytes.length} byte, danh sách ghi ${size}`)
        const hash = await to.put(name, bytes, type)
        const copy = await readR2(to, name)
        if (sha256Hex(copy.bytes) !== hash) throw new Error('bản chép không khớp bản gốc')
      }
      report.done++
      report.bytes += size
    } catch (error) {
      report.failed.push({ name, reason: error instanceof Error ? error.message : String(error) })
    }
  })
  return report
}

/**
 * Every file Supabase lists is on R2, whole: same size, and the bytes give the
 * hash taken from the original when it was copied. Costs no Supabase traffic.
 * @param {SupabaseBucket} from @param {R2Bucket} to @returns {Promise<Report>}
 */
export async function compare(from, to) {
  /** @type {Report} */
  const report = { done: 0, bytes: 0, already: 0, failed: [] }
  await inLanes(await from.list(), async ({ name, size }) => {
    try {
      const copy = await readR2(to, name)
      if (copy.bytes.length !== size) throw new Error(`khác dung lượng (${copy.bytes.length} và ${size})`)
      if (sha256Hex(copy.bytes) !== copy.hash) throw new Error('nội dung không khớp mã đối chiếu')
      report.done++
      report.bytes += size
    } catch (error) {
      report.failed.push({ name, reason: error instanceof Error ? error.message : String(error) })
    }
  })
  return report
}

/** @param {R2Bucket} from @param {SupabaseBucket} to @returns {Promise<Report>} */
export async function copyBack(from, to) {
  const [files, there] = await Promise.all([from.list(), to.list()])
  const names = new Set(there.map((f) => f.name))
  /** @type {Report} */
  const report = { done: 0, bytes: 0, already: 0, failed: [] }
  await inLanes(files, async ({ name }) => {
    if (names.has(name)) return void report.already++
    try {
      const { bytes, type } = await readR2(from, name)
      await to.write(name, bytes, type)
      if (sha256Hex(await to.read(name)) !== sha256Hex(bytes)) throw new Error('bản chép không khớp bản gốc')
      report.done++
      report.bytes += bytes.length
    } catch (error) {
      report.failed.push({ name, reason: error instanceof Error ? error.message : String(error) })
    }
  })
  return report
}

/** @param {R2Bucket} r2 */
export async function tryOut(r2) {
  const name = `kiem-tra-${randomUUID()}.txt`
  const bytes = new TextEncoder().encode('Minh Việt Travel')
  await r2.put(name, bytes, 'text/plain')
  try {
    if (sha256Hex((await readR2(r2, name)).bytes) !== sha256Hex(bytes)) throw new Error('R2 trả về nội dung khác')
    if (!(await r2.list()).some((f) => f.name === name)) throw new Error('R2 không liệt kê tệp vừa ghi')
  } finally {
    await r2.delete(name)
  }
}

/** @param {string} what @param {Report} report */
function print(what, report) {
  console.log(`${what}: ${report.done} tệp, ${(report.bytes / 1e6).toFixed(1)} MB. Đã có sẵn: ${report.already}. Lỗi: ${report.failed.length}.`)
  for (const { name, reason } of report.failed) console.log(`  !! ${name}: ${reason}`)
  if (report.failed.length) process.exitCode = 1
}

async function main() {
  const command = process.argv[2]
  if (!['kiem-tra', 'xem', 'chep', 'doi-chieu', 'chep-nguoc'].includes(command)) throw new Error('Dùng: chep-anh.mjs kiem-tra | xem | chep | doi-chieu | chep-nguoc')
  const config = r2Config(process.env)
  if (!config) throw new Error('Thiếu hoặc sai khóa R2 trong tệp môi trường (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_BUCKET)')
  const r2 = new R2Bucket(config)
  if (command === 'kiem-tra') {
    await tryOut(r2)
    return console.log('Khóa R2 dùng được: đã ghi, đọc, liệt kê và xóa một tệp thử.')
  }
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
  if (!url || !key) throw new Error('Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY')
  const supabase = new SupabaseBucket(url, key)
  if (command === 'xem') print('Sẽ chép sang R2 (chưa chép gì)', await copyToR2(supabase, r2, { write: false }))
  if (command === 'chep') print('Đã chép sang R2 và đối chiếu', await copyToR2(supabase, r2, { write: true }))
  if (command === 'doi-chieu') print('Có đủ và đúng trên R2', await compare(supabase, r2))
  if (command === 'chep-nguoc') print('Đã chép ngược về Supabase', await copyBack(r2, supabase))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`!! ${error instanceof Error ? error.message : error}`)
    process.exitCode = 1
  })
}
